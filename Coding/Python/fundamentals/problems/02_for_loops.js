/* made by tools/gen_topic_problems.py: change the problems there */
window.NB_PROBLEMS = [
 {
  "id": "times-table",
  "level": "Easy",
  "title": "Times table",
  "ask": "Print the first five multiples of `n`, one per line. For 7 that is 7, 14, 21, 28, 35.",
  "start": "n = 7",
  "hint": "`range(1, 6)` gives 1, 2, 3, 4, 5. What do you do with each one to get a multiple of `n`?",
  "answer": "n = 7\n\nfor i in range(1, 6):\n    print(n * i)",
  "why": "`range(1, 6)` stops before 6, so the loop runs five times.",
  "tests": [
   {
    "set": {},
    "out": "7\n14\n21\n28\n35\n"
   },
   {
    "set": {
     "n": "3"
    },
    "out": "3\n6\n9\n12\n15\n"
   }
  ]
 },
 {
  "id": "count-letter",
  "level": "Easy",
  "title": "Count a letter",
  "ask": "Count how many times `letter` appears in `word`. Print the number. Use a loop.",
  "start": "word = \"banana\"\nletter = \"a\"",
  "hint": "Start a counter at 0 before the loop. Add 1 each time the character matches.",
  "answer": "word = \"banana\"\nletter = \"a\"\n\ncount = 0\nfor ch in word:\n    if ch == letter:\n        count += 1\nprint(count)",
  "why": "The `print` is outside the loop, so it shows only the final count.",
  "tests": [
   {
    "set": {},
    "out": "3\n"
   },
   {
    "set": {
     "word": "\"committee\"",
     "letter": "\"t\""
    },
    "out": "2\n"
   },
   {
    "set": {
     "word": "\"sky\"",
     "letter": "\"a\""
    },
    "out": "0\n"
   }
  ]
 },
 {
  "id": "over-100",
  "level": "Medium",
  "title": "Prices over 100",
  "ask": "Print each price that is more than 100, with its position. Positions start at 1. The first line here is `1: 120`.",
  "start": "prices = [120, 80, 45, 200]",
  "hint": "`enumerate(prices, 1)` gives the position and the price together, and starts counting at 1.",
  "answer": "prices = [120, 80, 45, 200]\n\nfor i, price in enumerate(prices, 1):\n    if price > 100:\n        print(f\"{i}: {price}\")",
  "why": "The position counts every price, also the ones you skip. That is why 200 is number 4.",
  "tests": [
   {
    "set": {},
    "out": "1: 120\n4: 200\n"
   },
   {
    "set": {
     "prices": "[100, 101, 300]"
    },
    "out": "2: 101\n3: 300\n"
   }
  ]
 },
 {
  "id": "number-triangle",
  "level": "Hard",
  "title": "Number triangle",
  "ask": "Print a triangle with `rows` lines. Line 1 is `1`, line 2 is `1 2`, line 3 is `1 2 3`, and so on.",
  "start": "rows = 4",
  "hint": "Use one loop for the lines and one inside it for the numbers on that line. Build the line as text, then print it.",
  "answer": "rows = 4\n\nfor row in range(1, rows + 1):\n    line = \"\"\n    for n in range(1, row + 1):\n        line += str(n) + \" \"\n    print(line)",
  "why": "`line` is emptied at the start of every row. If you empty it before the outer loop, each row also keeps the rows before it.",
  "tests": [
   {
    "set": {},
    "out": "1 \n1 2 \n1 2 3 \n1 2 3 4 \n"
   },
   {
    "set": {
     "rows": "2"
    },
    "out": "1 \n1 2 \n"
   },
   {
    "set": {
     "rows": "6"
    },
    "out": "1 \n1 2 \n1 2 3 \n1 2 3 4 \n1 2 3 4 5 \n1 2 3 4 5 6 \n"
   }
  ]
 },
 {
  "id": "first-by-3",
  "level": "Hard",
  "title": "The first one that fits",
  "ask": "Print the first number in the list that divides by 3, then stop. If there is none, print `none`.",
  "start": "numbers = [14, 25, 9, 33, 40]",
  "hint": "Keep the result in a variable that starts as `\"none\"`. Change it when you find a match, and use `break`.",
  "answer": "numbers = [14, 25, 9, 33, 40]\n\nfound = \"none\"\nfor number in numbers:\n    if number % 3 == 0:\n        found = number\n        break\nprint(found)",
  "why": "Without `break` the loop goes on and you get the last match, 33, in place of the first.",
  "tests": [
   {
    "set": {},
    "out": "9\n"
   },
   {
    "set": {
     "numbers": "[4, 5, 7]"
    },
    "out": "none\n"
   },
   {
    "set": {
     "numbers": "[6, 9]"
    },
    "out": "6\n"
   }
  ]
 }
];
