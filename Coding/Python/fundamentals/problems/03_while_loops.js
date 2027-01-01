/* made by tools/gen_topic_problems.py: change the problems there */
window.NB_PROBLEMS = [
 {
  "id": "down-by-two",
  "level": "Easy",
  "title": "Down by two",
  "ask": "Print `start`, then keep taking away 2. Stop before the number goes below 0.",
  "start": "start = 10",
  "hint": "The loop should go on while the number is 0 or more: `>= 0`.",
  "answer": "start = 10\n\nwhile start >= 0:\n    print(start)\n    start -= 2",
  "why": "With an odd start the numbers never land on 0. `>= 0` still stops in time, `!= 0` would run forever.",
  "tests": [
   {
    "set": {},
    "out": "10\n8\n6\n4\n2\n0\n"
   },
   {
    "set": {
     "start": "7"
    },
    "out": "7\n5\n3\n1\n"
   },
   {
    "set": {
     "start": "0"
    },
    "out": "0\n"
   }
  ]
 },
 {
  "id": "weeks-to-save",
  "level": "Medium",
  "title": "Weeks to save",
  "ask": "You save `weekly` every week. Print how many weeks it takes until you have at least `goal`.",
  "start": "goal = 500\nweekly = 120",
  "hint": "You need two variables: the money so far and the weeks so far. Both start at 0.",
  "answer": "goal = 500\nweekly = 120\n\nsaved = 0\nweeks = 0\nwhile saved < goal:\n    saved += weekly\n    weeks += 1\nprint(weeks)",
  "why": "The condition is `<`, not `<=`. When you have exactly the goal, you are done.",
  "tests": [
   {
    "set": {},
    "out": "5\n"
   },
   {
    "set": {
     "goal": "360",
     "weekly": "120"
    },
    "out": "3\n"
   },
   {
    "set": {
     "goal": "100",
     "weekly": "250"
    },
    "out": "1\n"
   }
  ]
 },
 {
  "id": "add-digits",
  "level": "Medium",
  "title": "Add up the digits",
  "ask": "Add up the digits of `n` and print the sum. For 4729 that is 4 + 7 + 2 + 9 = 22.",
  "start": "n = 4729",
  "hint": "`n % 10` is the last digit. `n // 10` is the number without its last digit.",
  "answer": "n = 4729\n\ntotal = 0\nwhile n > 0:\n    total += n % 10\n    n = n // 10\nprint(total)",
  "why": "Each round removes one digit, so `n` gets to 0 and the loop ends.",
  "tests": [
   {
    "set": {},
    "out": "22\n"
   },
   {
    "set": {
     "n": "90"
    },
    "out": "9\n"
   },
   {
    "set": {
     "n": "100001"
    },
    "out": "2\n"
   }
  ]
 },
 {
  "id": "three-tries",
  "level": "Hard",
  "title": "Three tries",
  "ask": "Go through `guesses` from the start. Print `wrong` for each wrong guess. At the right guess print `correct` and stop. After three wrong guesses print `out of tries` and stop. There are always at least three guesses.",
  "start": "guesses = [3, 8, 5, 9]\nsecret = 5",
  "hint": "Count the tries, and use the count as the position in the list. A variable like `found = False` tells you after the loop how it ended.",
  "answer": "guesses = [3, 8, 5, 9]\nsecret = 5\n\ntries = 0\nfound = False\nwhile tries < 3 and not found:\n    if guesses[tries] == secret:\n        print(\"correct\")\n        found = True\n    else:\n        print(\"wrong\")\n    tries += 1\nif not found:\n    print(\"out of tries\")",
  "why": "The third guess can still be right. So you can only say `out of tries` after the loop, not at try number three.",
  "tests": [
   {
    "set": {},
    "out": "wrong\nwrong\ncorrect\n"
   },
   {
    "set": {
     "guesses": "[1, 2, 4, 5]"
    },
    "out": "wrong\nwrong\nwrong\nout of tries\n"
   },
   {
    "set": {
     "guesses": "[5, 1, 2]"
    },
    "out": "correct\n"
   }
  ]
 }
];
