/* made by tools/gen_topic_problems.py: change the problems there */
window.NB_PROBLEMS = [
 {
  "id": "safe-division",
  "level": "Easy",
  "title": "Safe division",
  "ask": "Print `a / b`. If `b` is 0, print `cannot divide by zero`. Use `try` and `except`.",
  "start": "a = 10\nb = 0",
  "hint": "Dividing by 0 raises a `ZeroDivisionError`. Put the division inside `try`.",
  "answer": "a = 10\nb = 0\n\ntry:\n    print(a / b)\nexcept ZeroDivisionError:\n    print(\"cannot divide by zero\")",
  "why": "When `a / b` raises the error, the `print` around it does not happen. Python goes straight to `except`.",
  "tests": [
   {
    "set": {},
    "out": "cannot divide by zero\n"
   },
   {
    "set": {
     "b": "4"
    },
    "out": "2.5\n"
   }
  ]
 },
 {
  "id": "double-it",
  "level": "Easy",
  "title": "Double it, if you can",
  "ask": "Turn `text` into a whole number and print it times 2. If it is not a whole number, print `not a number`.",
  "start": "text = \"abc\"",
  "hint": "`int(text)` raises a `ValueError` when the text is not a whole number.",
  "answer": "text = \"abc\"\n\ntry:\n    number = int(text)\nexcept ValueError:\n    print(\"not a number\")\nelse:\n    print(number * 2)",
  "why": "`else` runs only when nothing went wrong. So only the risky line stands in `try`.",
  "tests": [
   {
    "set": {},
    "out": "not a number\n"
   },
   {
    "set": {
     "text": "\"21\""
    },
    "out": "42\n"
   },
   {
    "set": {
     "text": "\"-4\""
    },
    "out": "-8\n"
   }
  ]
 },
 {
  "id": "skip-bad",
  "level": "Medium",
  "title": "Skip the bad ones",
  "ask": "Add up the values that are whole numbers. Skip the others, but count them. Print the total on the first line and the number of skipped values on the second.",
  "start": "values = [\"10\", \"x\", \"5\", \"\", \"7\"]",
  "hint": "Put the `try` inside the loop, so that one bad value does not end the loop.",
  "answer": "values = [\"10\", \"x\", \"5\", \"\", \"7\"]\n\ntotal = 0\nskipped = 0\nfor value in values:\n    try:\n        total += int(value)\n    except ValueError:\n        skipped += 1\nprint(total)\nprint(skipped)",
  "why": "With `try` around the whole loop, the first bad value would stop everything after it.",
  "tests": [
   {
    "set": {},
    "out": "22\n2\n"
   },
   {
    "set": {
     "values": "[\"1\", \"2\"]"
    },
    "out": "3\n0\n"
   },
   {
    "set": {
     "values": "[\"a\", \"b\"]"
    },
    "out": "0\n2\n"
   }
  ]
 },
 {
  "id": "two-errors",
  "level": "Medium",
  "title": "Two kinds of error",
  "ask": "Look up `item` in `prices`, turn its price into a whole number and print it. If the item is not there, print `no such item`. If the price is not a number, print `bad price`.",
  "start": "prices = {\"rice\": \"450\", \"milk\": \"two hundred\"}\nitem = \"milk\"",
  "hint": "A missing key raises a `KeyError`. Bad text in `int()` raises a `ValueError`. One `try` can have two `except` parts.",
  "answer": "prices = {\"rice\": \"450\", \"milk\": \"two hundred\"}\nitem = \"milk\"\n\ntry:\n    print(int(prices[item]))\nexcept KeyError:\n    print(\"no such item\")\nexcept ValueError:\n    print(\"bad price\")",
  "why": "Name the errors you expect. A bare `except:` would hide every other mistake too, also a wrong variable name.",
  "tests": [
   {
    "set": {},
    "out": "bad price\n"
   },
   {
    "set": {
     "item": "\"rice\""
    },
    "out": "450\n"
   },
   {
    "set": {
     "item": "\"eggs\""
    },
    "out": "no such item\n"
   }
  ]
 },
 {
  "id": "set-speed",
  "level": "Hard",
  "title": "Refuse a bad speed",
  "ask": "Write a function `set_speed(speed)` that returns the speed. If it is below 0 or above 120, raise a `ValueError` with the message `speed must be 0 to 120`.",
  "start": "# write set_speed(speed) here",
  "hint": "Test first, and use `raise ValueError(\"...\")`. The `return` comes after that.",
  "answer": "# write set_speed(speed) here\n\ndef set_speed(speed):\n    if speed < 0 or speed > 120:\n        raise ValueError(\"speed must be 0 to 120\")\n    return speed\n\nprint(set_speed(80))",
  "why": "`raise` ends the function at once, so `return` is reached only with a good speed. The caller decides what to do about the error.",
  "tests": [
   {
    "set": {},
    "add": "print(set_speed(80))",
    "out": "80\n"
   },
   {
    "set": {},
    "add": "print(set_speed(0), set_speed(120))",
    "out": "0 120\n"
   },
   {
    "set": {},
    "add": "try:\n    set_speed(-5)\nexcept ValueError as e:\n    print(e)",
    "out": "speed must be 0 to 120\n"
   },
   {
    "set": {},
    "add": "try:\n    set_speed(121)\nexcept ValueError as e:\n    print(e)",
    "out": "speed must be 0 to 120\n"
   }
  ]
 }
];
