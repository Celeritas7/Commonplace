#!/usr/bin/env python3
"""The problems at the end of the topic notebooks. Write them here, then run:  python3 Coding/Python/tools/gen_topic_problems.py
It runs every answer with every set of values and writes fundamentals/problems/<notebook>.js with the expected output.

A problem: id (never change it: what you solved is saved under it), level, title, ask, start (the lines given, one value per line),
hint, answer (must start with the given lines), why, also (other values the check tries, so a typed-in result does not pass).
F: the task is a function; the check adds each of `calls` under the code and looks at what that prints.
R: the result is random; `judge` runs the code many times, go(times, name=value) gives what each run printed, and no(reason, output)
says what is wrong. `wrong` are programs that must not pass; they are tried here only.
"""
import ast, contextlib, io, json, random, re
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "fundamentals" / "problems"


def P(id, level, title, ask, start, hint, body, why, also):
    return dict(id=id, level=level, title=title, ask=ask, start=start, hint=hint, body=body, why=why, also=also)



def F(id, level, title, ask, start, hint, body, why, calls):
    return P(id, level, title, ask, start, hint, body, why, []) | {"calls": calls}


def R(id, level, title, ask, start, hint, body, why, judge, wrong):
    return P(id, level, title, ask, start, hint, body, why, []) | {"judge": JUDGE + judge, "wrong": wrong}


# runs in the page (lesson-run.js) under a line SRC = "<the code>"; what it prints is the reason, then \x1e, then the output
JUDGE = """import ast, contextlib, io, random, re
def no(reason, out=""):
    print(reason + "\\x1e" + out)
    raise SystemExit
def go(times, **values):
    src = SRC
    for name, value in values.items():
        src, n = re.subn(rf"(?m)^{name}[ \\t]*=(?!=).*$", lambda m: f"{name} = {value!r}", src, count=1)
        if not n: no("Keep the given line that sets " + name + ". The check puts other values there.")
    code = compile(src, "your_code.py", "exec")
    for seed in range(times):
        random.seed(seed)
        out = io.StringIO()
        with contextlib.redirect_stdout(out): exec(code, {"__name__": "__main__"})
        yield "\\n".join(line.rstrip() for line in out.getvalue().rstrip().split("\\n"))
"""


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
"06_strings": [
 P("file-name", "Easy", "Make a file name",
   "Turn `title` into a file name: no spaces at the ends, small letters only, and `_` in place of each space. Print it. Here it is `my_holiday_photos`.",
   'title = "  My Holiday Photos "',
   "`strip()`, `lower()` and `replace()` each give back a new string, so you can write them one after the other.",
   'print(title.strip().lower().replace(" ", "_"))',
   "`strip()` comes before `replace()`. The other way round, the spaces at the ends also become `_`.",
   [{"title": '"Trip Plan"'}, {"title": '" A  B "'}]),
 P("initials", "Easy", "Initials",
   "`name` is a first name and a last name. Print the two first letters as capitals. Here that is `AL`.",
   'name = "ada lovelace"',
   "`name.split()` gives a list with the two words. `[0]` on a word gives its first letter.",
   "first, last = name.split()\nprint((first[0] + last[0]).upper())",
   "`split()` with nothing in the brackets cuts at spaces.",
   [{"name": '"Ravi Shah"'}]),
 P("receipt-line", "Medium", "Receipt line",
   "Print one line with the item, the quantity and the total. The total always has two decimals. Here the line is `rice x 3 = 1351.50`.",
   'item = "rice"\nprice = 450.5\nquantity = 3',
   "In an f-string, `:.2f` after a value shows it with two decimals: `{total:.2f}`.",
   'total = price * quantity\nprint(f"{item} x {quantity} = {total:.2f}")',
   "Without `:.2f` Python prints 1351.5. The format changes only how the number looks, not its value.",
   [{"item": '"milk"', "price": "210", "quantity": "2"}]),
 P("palindrome", "Medium", "Same both ways",
   "Print `yes` if the word reads the same from both ends. Print `no` if it does not. Capital and small letters count as the same.",
   'word = "Level"',
   "`word[::-1]` is the word backwards. Make the letters small before you compare.",
   'small = word.lower()\nif small == small[::-1]:\n    print("yes")\nelse:\n    print("no")',
   "Without `lower()`, `Level` and `leveL` are different strings.",
   [{"word": '"Python"'}, {"word": '"noon"'}]),
 P("longest-word", "Hard", "The longest word",
   "Print the longest word in `sentence` and its length. If two words are equally long, take the first one. Here it is `powerful 8`.",
   'sentence = "python is powerful and easy to read"',
   "You need a loop over `sentence.split()`. Keep the longest word so far in a variable that starts as an empty string.",
   'longest = ""\nfor word in sentence.split():\n    if len(word) > len(longest):\n        longest = word\nprint(longest, len(longest))',
   "With `>` a word of the same length does not replace the first one. With `>=` you would get the last one.",
   [{"sentence": '"one two six"'}, {"sentence": '"a bb ccc dd"'}]),
],
"07_exceptions": [
 P("safe-division", "Easy", "Safe division",
   "Print `a / b`. If `b` is 0, print `cannot divide by zero`. Use `try` and `except`.",
   "a = 10\nb = 0",
   "Dividing by 0 raises a `ZeroDivisionError`. Put the division inside `try`.",
   'try:\n    print(a / b)\nexcept ZeroDivisionError:\n    print("cannot divide by zero")',
   "When `a / b` raises the error, the `print` around it does not happen. Python goes straight to `except`.",
   [{"b": "4"}]),
 P("double-it", "Easy", "Double it, if you can",
   "Turn `text` into a whole number and print it times 2. If it is not a whole number, print `not a number`.",
   'text = "abc"',
   "`int(text)` raises a `ValueError` when the text is not a whole number.",
   'try:\n    number = int(text)\nexcept ValueError:\n    print("not a number")\nelse:\n    print(number * 2)',
   "`else` runs only when nothing went wrong. So only the risky line stands in `try`.",
   [{"text": '"21"'}, {"text": '"-4"'}]),
 P("skip-bad", "Medium", "Skip the bad ones",
   "Add up the values that are whole numbers. Skip the others, but count them. Print the total on the first line and the number of skipped values on the second.",
   'values = ["10", "x", "5", "", "7"]',
   "Put the `try` inside the loop, so that one bad value does not end the loop.",
   "total = 0\nskipped = 0\nfor value in values:\n    try:\n        total += int(value)\n    except ValueError:\n        skipped += 1\nprint(total)\nprint(skipped)",
   "With `try` around the whole loop, the first bad value would stop everything after it.",
   [{"values": '["1", "2"]'}, {"values": '["a", "b"]'}]),
 P("two-errors", "Medium", "Two kinds of error",
   "Look up `item` in `prices`, turn its price into a whole number and print it. If the item is not there, print `no such item`. If the price is not a number, print `bad price`.",
   'prices = {"rice": "450", "milk": "two hundred"}\nitem = "milk"',
   "A missing key raises a `KeyError`. Bad text in `int()` raises a `ValueError`. One `try` can have two `except` parts.",
   'try:\n    print(int(prices[item]))\nexcept KeyError:\n    print("no such item")\nexcept ValueError:\n    print("bad price")',
   "Name the errors you expect. A bare `except:` would hide every other mistake too, also a wrong variable name.",
   [{"item": '"rice"'}, {"item": '"eggs"'}]),
 F("set-speed", "Hard", "Refuse a bad speed",
   "Write a function `set_speed(speed)` that returns the speed. If it is below 0 or above 120, raise a `ValueError` with the message `speed must be 0 to 120`.",
   "# write set_speed(speed) here",
   "Test first, and use `raise ValueError(\"...\")`. The `return` comes after that.",
   'def set_speed(speed):\n    if speed < 0 or speed > 120:\n        raise ValueError("speed must be 0 to 120")\n    return speed\n\nprint(set_speed(80))',
   "`raise` ends the function at once, so `return` is reached only with a good speed. The caller decides what to do about the error.",
   ["print(set_speed(80))", "print(set_speed(0), set_speed(120))",
    "try:\n    set_speed(-5)\nexcept ValueError as e:\n    print(e)", "try:\n    set_speed(121)\nexcept ValueError as e:\n    print(e)"]),
],
"08_functions": [
 F("fahrenheit", "Easy", "Celsius to Fahrenheit",
   "Write a function `to_fahrenheit(c)` that returns the temperature in Fahrenheit: `c` times 9, divided by 5, plus 32. Then call it to try it out.",
   "# write to_fahrenheit(c) here",
   "Use `return`, not `print`, inside the function.",
   "def to_fahrenheit(c):\n    return c * 9 / 5 + 32\n\nprint(to_fahrenheit(100))",
   "A function that only prints gives back `None`. With `return` you can use the result in the next sum.",
   ["print(to_fahrenheit(100))", "print(to_fahrenheit(0))", "print(to_fahrenheit(-40))"]),
 F("greeting", "Easy", "A greeting with a default",
   "Write a function `greeting(name)` that returns `Hello, Mia!` for the name Mia. Without a name it returns `Hello, friend!`",
   "# write greeting(name) here",
   "Give the parameter a default value in the first line: `name=\"friend\"`.",
   'def greeting(name="friend"):\n    return f"Hello, {name}!"\n\nprint(greeting("Mia"))\nprint(greeting())',
   "The default is used only when the call leaves the value out.",
   ['print(greeting("Mia"))', "print(greeting())", 'print(greeting(name="Ken"))']),
 F("average", "Medium", "Average of any amount",
   "Write a function `average(...)` that takes any amount of numbers and returns their average. With no numbers it returns 0.",
   "# write average here",
   "`*numbers` collects all the values in a tuple. `sum()` and `len()` work on it.",
   "def average(*numbers):\n    if not numbers:\n        return 0\n    return sum(numbers) / len(numbers)\n\nprint(average(4, 8, 9))",
   "The test for no numbers comes first. Without it, `average()` divides by zero.",
   ["print(average(4, 8, 9))", "print(average(5))", "print(average())"]),
 F("low-high", "Medium", "Two results at once",
   "Write a function `low_high(numbers)` that takes a list and returns two values: the smallest and the largest.",
   "# write low_high(numbers) here",
   "`return a, b` gives back both values as a tuple. `min()` and `max()` find them.",
   "def low_high(numbers):\n    return min(numbers), max(numbers)\n\nlow, high = low_high([3, 9, 1])\nprint(low, high)",
   "A second `return` line would never run. Both values go in the same `return`.",
   ["low, high = low_high([3, 9, 1])\nprint(low, high)", "low, high = low_high([-2])\nprint(low, high)"]),
 F("cheapest", "Hard", "The cheapest ones",
   "`items` is a list of tuples: a name and a price. Write a function `cheapest(items, count)` that returns a list with the names of the `count` cheapest items, cheapest first. If the call leaves `count` out, it is 1.",
   '# write cheapest(items, count) here\nshop = [("rice", 450), ("milk", 210), ("eggs", 280)]',
   "`sorted(items, key=lambda item: item[1])` sorts by price. Then take a slice and keep only the names.",
   "def cheapest(items, count=1):\n    by_price = sorted(items, key=lambda item: item[1])\n    names = []\n    for name, price in by_price[:count]:\n        names.append(name)\n    return names\n\nprint(cheapest(shop, 2))",
   "`sorted()` makes a new list, so `shop` stays as it was. `shop.sort()` would change the caller's list.",
   ["print(cheapest(shop, 2))", "print(cheapest(shop))", 'print(cheapest([("pen", 90), ("cup", 300), ("bag", 50)], 3))', "cheapest(shop, 3)\nprint(shop)"]),
],
"01_random_module": [
 R("two-dice", "Easy", "Roll two dice",
   "Roll two dice, 1 to 6 each. Print both and their sum on one line, like `3 + 5 = 8`.",
   "import random",
   "`random.randint(1, 6)` can give 1, 6 and everything between. Keep each roll in a variable, because you need it twice.",
   'a = random.randint(1, 6)\nb = random.randint(1, 6)\nprint(f"{a} + {b} = {a + b}")',
   "If you call `randint` again for the sum, you get new rolls and the sum is wrong.",
   """
seen = set()
for out in go(300):
    m = re.fullmatch(r"(-?\\d+) \\+ (-?\\d+) = (-?\\d+)", out)
    if not m: no("The line should look like 3 + 5 = 8.", out)
    a, b, total = map(int, m.groups())
    if not (1 <= a <= 6 and 1 <= b <= 6): no("A die shows 1 to 6.", out)
    if a + b != total: no("The sum does not fit the two dice.", out)
    seen |= {("first", a), ("second", b)}
if len(seen) < 12: no("In 300 runs, some of the numbers 1 to 6 never came up on a die.", out)
""",
   ['print("3 + 5 = 8")', 'a = random.randrange(1, 6)\nb = random.randrange(1, 6)\nprint(f"{a} + {b} = {a + b}")',
    'a = random.randint(1, 6)\nb = random.randint(1, 6)\nprint(f"{a} + {b} = {random.randint(2, 12)}")']),
 R("winner", "Easy", "Pick a winner",
   "Pick one name at random and print it like this: `Winner: Ken`. Every name must have a chance.",
   'import random\nnames = ["Mia", "Ken", "Ravi", "Sara"]',
   "`random.choice()` takes a list and gives back one item.",
   'print("Winner:", random.choice(names))',
   "`names[random.randint(0, 4)]` looks right, but it sometimes asks for position 4, which does not exist.",
   """
for names in (["Mia", "Ken", "Ravi", "Sara"], ["Ana", "Bo"]):
    seen = set()
    for out in go(200, names=names):
        if out not in ["Winner: " + n for n in names]: no("It should print Winner: and one name from the list. The list was " + str(names) + ".", out)
        seen.add(out)
    if len(seen) < len(names): no("In 200 runs, not every name in " + str(names) + " was picked.", out)
""",
   ['print("Winner: Ken")', 'print("Winner:", names[random.randint(0, 1)])', 'print("Winner:", names[random.randint(0, 4)])']),
 R("lottery", "Medium", "Lottery numbers",
   "Print a list with 5 different numbers from 1 to 30, from small to large.",
   "import random",
   "`random.sample(range(1, 31), 5)` picks 5 items and never the same one twice. `sorted()` puts them in order.",
   "print(sorted(random.sample(range(1, 31), 5)))",
   "`random.choices` can pick the same number twice. `sample` cannot.",
   """
seen = set()
for out in go(300):
    try: numbers = ast.literal_eval(out)
    except Exception: no("It should print one list of numbers, like [2, 9, 14, 20, 27].", out)
    if not isinstance(numbers, list) or len(numbers) != 5: no("It should be a list with 5 numbers.", out)
    if len(set(numbers)) < 5: no("The same number came up twice.", out)
    if not set(numbers) <= set(range(1, 31)): no("The numbers should be 1 to 30.", out)
    if numbers != sorted(numbers): no("The numbers should go from small to large.", out)
    seen |= set(numbers)
if len(seen) < 30: no("In 300 runs, some of the numbers 1 to 30 never came up.", out)
""",
   ["print([1, 2, 3, 4, 5])", "print(random.sample(range(1, 31), 5))", "print(sorted(random.choices(range(1, 31), k=5)))", "print(sorted(random.sample(range(1, 30), 5)))"]),
 R("shuffled-copy", "Medium", "Shuffle a copy",
   "Print the cards in a random order, as a list. On the next line print `cards`, still in the first order.",
   'import random\ncards = ["A", "K", "Q", "J", "10"]',
   "`random.shuffle()` changes the list itself. Make a copy first with `cards.copy()`.",
   "mixed = cards.copy()\nrandom.shuffle(mixed)\nprint(mixed)\nprint(cards)",
   "`mixed = cards` is not a copy. Both names would point to the same list, and both would be shuffled.",
   """
for cards in (["A", "K", "Q", "J", "10"], [1, 2, 3, 4, 5, 6]):
    seen = set()
    for out in go(60, cards=cards):
        lines = out.split("\\n")
        if len(lines) != 2: no("It should print two lines.", out)
        try: mixed = ast.literal_eval(lines[0])
        except Exception: no("The first line should be a list.", out)
        if lines[1] != str(cards): no("The second line should be the cards in their first order: " + str(cards), out)
        if not isinstance(mixed, list) or sorted(map(str, mixed)) != sorted(map(str, cards)): no("The first line should have every card once.", out)
        seen.add(lines[0])
    if len(seen) < 10: no("The order is the same in too many runs.", out)
""",
   ["mixed = cards\nrandom.shuffle(mixed)\nprint(mixed)\nprint(cards)", "print(cards)\nprint(cards)", "print(random.choices(cards, k=len(cards)))\nprint(cards)"]),
 R("password", "Hard", "Password with a digit",
   "Print a random password with `length` characters. Use only `letters` and `digits`, with at least one digit. The digit must not always be in the same place.",
   'import random\nletters = "abcdefghijklmnopqrstuvwxyz"\ndigits = "0123456789"\nlength = 8',
   "Pick one digit first and fill up the rest from `letters + digits`. Then shuffle the list and join it.",
   'chars = [random.choice(digits)]\nchars += random.choices(letters + digits, k=length - 1)\nrandom.shuffle(chars)\nprint("".join(chars))',
   "Picking everything from `letters + digits` gives a digit most of the time, but not always. For real passwords use the `secrets` module: `random` can be predicted.",
   """
for length in (8, 5, 12):
    seen, places = set(), set()
    for out in go(200, length=length):
        if len(out) != length: no("With length = " + str(length) + " it should have " + str(length) + " characters.", out)
        if not re.fullmatch("[a-z0-9]+", out): no("Use only the letters and digits given.", out)
        places |= {i for i, c in enumerate(out) if c.isdigit() and sum(map(str.isdigit, out)) == 1}
        if not re.search("[0-9]", out): no("This one has no digit.", out)
        if not re.search("[a-z]", "".join(seen) + out) and len(seen) > 20: no("There are no letters.", out)
        seen.add(out)
    if len(seen) < 100: no("The password is the same in too many runs.", out)
    if len(places) < 3: no("The digit is always in the same place.", out)
""",
   ['print("abcdefg1")', 'print("".join(random.choices(letters + digits, k=length)))',
    'print(random.choice(digits) + "".join(random.choices(letters, k=length - 1)))', 'print("".join(random.choices(letters, k=length)))']),
],
}


def run(src):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        exec(compile(src, "answer", "exec"), {"__name__": "__main__"})
    return out.getvalue()


def judged(p, code):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        try:
            exec(p["judge"], {"__name__": "__main__", "SRC": code})
        except SystemExit:
            pass
        except Exception as e:
            print(type(e).__name__)
    return out.getvalue()


def main():
    OUT.mkdir(exist_ok=True)
    for book, items in BANK.items():
        assert len({p["id"] for p in items}) == len(items)
        rows = []
        for p in items:
            code = p["start"] + "\n\n" + p["body"]
            row = {k: p[k] for k in ("id", "level", "title", "ask", "start", "hint")} | {"answer": code, "why": p["why"]}
            if "judge" in p:
                assert judged(p, code) == "", (p["id"], judged(p, code))
                for w in p["wrong"]:
                    said = judged(p, p["start"] + "\n" + w)
                    assert said, (p["id"], "passes but should not", w)
                    print("  ", p["id"], "|", said.split("\x1e")[0].strip())
                rows.append(row | {"tests": [{"set": {}}], "judge": p["judge"]})
                continue
            if "calls" in p:
                run(code)
                rows.append(row | {"tests": [{"set": {}, "add": c, "out": run(code + '\nprint("\x1e")\n' + c).split("\x1e\n")[1]} for c in p["calls"]]})
                continue
            tests = []
            for values in [{}] + p["also"]:
                src = code
                for name, value in values.items():
                    src, n = re.subn(rf"(?m)^{name} = .*$", lambda m: f"{name} = {value}", src, count=1)
                    assert n == 1, (p["id"], name)
                tests.append({"set": values, "out": run(src)})
            assert len({t["out"] for t in tests}) > 1, p["id"]
            rows.append(row | {"tests": tests})
        (OUT / f"{book}.js").write_text("/* made by tools/gen_topic_problems.py: change the problems there */\nwindow.NB_PROBLEMS = "
                                        + json.dumps(rows, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8", newline="\n")
        print(book, len(rows), "problems", sum(len(r["tests"]) for r in rows), "checks")


if __name__ == "__main__":
    main()
