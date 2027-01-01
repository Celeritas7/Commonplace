/* made by tools/gen_topic_problems.py: change the problems there */
window.NB_PROBLEMS = [
 {
  "id": "fahrenheit",
  "level": "Easy",
  "title": "Celsius to Fahrenheit",
  "ask": "Write a function `to_fahrenheit(c)` that returns the temperature in Fahrenheit: `c` times 9, divided by 5, plus 32. Then call it to try it out.",
  "start": "# write to_fahrenheit(c) here",
  "hint": "Use `return`, not `print`, inside the function.",
  "answer": "# write to_fahrenheit(c) here\n\ndef to_fahrenheit(c):\n    return c * 9 / 5 + 32\n\nprint(to_fahrenheit(100))",
  "why": "A function that only prints gives back `None`. With `return` you can use the result in the next sum.",
  "tests": [
   {
    "set": {},
    "add": "print(to_fahrenheit(100))",
    "out": "212.0\n"
   },
   {
    "set": {},
    "add": "print(to_fahrenheit(0))",
    "out": "32.0\n"
   },
   {
    "set": {},
    "add": "print(to_fahrenheit(-40))",
    "out": "-40.0\n"
   }
  ]
 },
 {
  "id": "greeting",
  "level": "Easy",
  "title": "A greeting with a default",
  "ask": "Write a function `greeting(name)` that returns `Hello, Mia!` for the name Mia. Without a name it returns `Hello, friend!`",
  "start": "# write greeting(name) here",
  "hint": "Give the parameter a default value in the first line: `name=\"friend\"`.",
  "answer": "# write greeting(name) here\n\ndef greeting(name=\"friend\"):\n    return f\"Hello, {name}!\"\n\nprint(greeting(\"Mia\"))\nprint(greeting())",
  "why": "The default is used only when the call leaves the value out.",
  "tests": [
   {
    "set": {},
    "add": "print(greeting(\"Mia\"))",
    "out": "Hello, Mia!\n"
   },
   {
    "set": {},
    "add": "print(greeting())",
    "out": "Hello, friend!\n"
   },
   {
    "set": {},
    "add": "print(greeting(name=\"Ken\"))",
    "out": "Hello, Ken!\n"
   }
  ]
 },
 {
  "id": "average",
  "level": "Medium",
  "title": "Average of any amount",
  "ask": "Write a function `average(...)` that takes any amount of numbers and returns their average. With no numbers it returns 0.",
  "start": "# write average here",
  "hint": "`*numbers` collects all the values in a tuple. `sum()` and `len()` work on it.",
  "answer": "# write average here\n\ndef average(*numbers):\n    if not numbers:\n        return 0\n    return sum(numbers) / len(numbers)\n\nprint(average(4, 8, 9))",
  "why": "The test for no numbers comes first. Without it, `average()` divides by zero.",
  "tests": [
   {
    "set": {},
    "add": "print(average(4, 8, 9))",
    "out": "7.0\n"
   },
   {
    "set": {},
    "add": "print(average(5))",
    "out": "5.0\n"
   },
   {
    "set": {},
    "add": "print(average())",
    "out": "0\n"
   }
  ]
 },
 {
  "id": "low-high",
  "level": "Medium",
  "title": "Two results at once",
  "ask": "Write a function `low_high(numbers)` that takes a list and returns two values: the smallest and the largest.",
  "start": "# write low_high(numbers) here",
  "hint": "`return a, b` gives back both values as a tuple. `min()` and `max()` find them.",
  "answer": "# write low_high(numbers) here\n\ndef low_high(numbers):\n    return min(numbers), max(numbers)\n\nlow, high = low_high([3, 9, 1])\nprint(low, high)",
  "why": "A second `return` line would never run. Both values go in the same `return`.",
  "tests": [
   {
    "set": {},
    "add": "low, high = low_high([3, 9, 1])\nprint(low, high)",
    "out": "1 9\n"
   },
   {
    "set": {},
    "add": "low, high = low_high([-2])\nprint(low, high)",
    "out": "-2 -2\n"
   }
  ]
 },
 {
  "id": "cheapest",
  "level": "Hard",
  "title": "The cheapest ones",
  "ask": "`items` is a list of tuples: a name and a price. Write a function `cheapest(items, count)` that returns a list with the names of the `count` cheapest items, cheapest first. If the call leaves `count` out, it is 1.",
  "start": "# write cheapest(items, count) here\nshop = [(\"rice\", 450), (\"milk\", 210), (\"eggs\", 280)]",
  "hint": "`sorted(items, key=lambda item: item[1])` sorts by price. Then take a slice and keep only the names.",
  "answer": "# write cheapest(items, count) here\nshop = [(\"rice\", 450), (\"milk\", 210), (\"eggs\", 280)]\n\ndef cheapest(items, count=1):\n    by_price = sorted(items, key=lambda item: item[1])\n    names = []\n    for name, price in by_price[:count]:\n        names.append(name)\n    return names\n\nprint(cheapest(shop, 2))",
  "why": "`sorted()` makes a new list, so `shop` stays as it was. `shop.sort()` would change the caller's list.",
  "tests": [
   {
    "set": {},
    "add": "print(cheapest(shop, 2))",
    "out": "['milk', 'eggs']\n"
   },
   {
    "set": {},
    "add": "print(cheapest(shop))",
    "out": "['milk']\n"
   },
   {
    "set": {},
    "add": "print(cheapest([(\"pen\", 90), (\"cup\", 300), (\"bag\", 50)], 3))",
    "out": "['bag', 'pen', 'cup']\n"
   },
   {
    "set": {},
    "add": "cheapest(shop, 3)\nprint(shop)",
    "out": "[('rice', 450), ('milk', 210), ('eggs', 280)]\n"
   }
  ]
 }
];
