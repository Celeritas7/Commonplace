/* made by tools/gen_topic_problems.py: change the problems there */
window.NB_PROBLEMS = [
 {
  "id": "odd-even",
  "level": "Easy",
  "title": "Odd or even",
  "ask": "Print `even` if `n` is even. Print `odd` if it is not.",
  "start": "n = 14",
  "hint": "An even number has no remainder when you divide it by 2. `%` gives the remainder.",
  "answer": "n = 14\n\nif n % 2 == 0:\n    print(\"even\")\nelse:\n    print(\"odd\")",
  "why": "0 is even too: `0 % 2` is 0.",
  "tests": [
   {
    "set": {},
    "out": "even\n"
   },
   {
    "set": {
     "n": "9"
    },
    "out": "odd\n"
   },
   {
    "set": {
     "n": "0"
    },
    "out": "even\n"
   }
  ]
 },
 {
  "id": "ticket-price",
  "level": "Easy",
  "title": "Ticket price",
  "ask": "Print the price of a ticket. Under 6 years: `free`. From 6 to 17: `500`. From 18: `1000`.",
  "start": "age = 15",
  "hint": "Check the youngest group first, then `elif` for the next one. Take care with exactly 6 and exactly 18.",
  "answer": "age = 15\n\nif age < 6:\n    print(\"free\")\nelif age < 18:\n    print(500)\nelse:\n    print(1000)",
  "why": "The second test does not need `age >= 6`. Python gets there only when the first test was false.",
  "tests": [
   {
    "set": {},
    "out": "500\n"
   },
   {
    "set": {
     "age": "5"
    },
    "out": "free\n"
   },
   {
    "set": {
     "age": "6"
    },
    "out": "500\n"
   },
   {
    "set": {
     "age": "17"
    },
    "out": "500\n"
   },
   {
    "set": {
     "age": "18"
    },
    "out": "1000\n"
   }
  ]
 },
 {
  "id": "leap-year",
  "level": "Medium",
  "title": "Leap year",
  "ask": "Print `leap` or `not leap`. A leap year divides by 4. But a year that divides by 100 is not a leap year, unless it also divides by 400.",
  "start": "year = 2024",
  "hint": "Put the strictest rule first: 400, then 100, then 4.",
  "answer": "year = 2024\n\nif year % 400 == 0:\n    print(\"leap\")\nelif year % 100 == 0:\n    print(\"not leap\")\nelif year % 4 == 0:\n    print(\"leap\")\nelse:\n    print(\"not leap\")",
  "why": "The order matters. If you test 4 first, 1900 is called a leap year, and it was not one.",
  "tests": [
   {
    "set": {},
    "out": "leap\n"
   },
   {
    "set": {
     "year": "1900"
    },
    "out": "not leap\n"
   },
   {
    "set": {
     "year": "2000"
    },
    "out": "leap\n"
   },
   {
    "set": {
     "year": "2023"
    },
    "out": "not leap\n"
   }
  ]
 },
 {
  "id": "login",
  "level": "Hard",
  "title": "Login check",
  "ask": "The right user is `mia` and the right password is `cobra7`. If `attempts` is 3 or more, print `locked`, whatever else is true. If both are right, print `welcome`. If only the user is right, print `wrong password`. If not, print `unknown user`.",
  "start": "user = \"mia\"\npassword = \"cobra\"\nattempts = 1",
  "hint": "There are four results, so four branches. Which one must win over all the others? Test that one first.",
  "answer": "user = \"mia\"\npassword = \"cobra\"\nattempts = 1\n\nif attempts >= 3:\n    print(\"locked\")\nelif user == \"mia\" and password == \"cobra7\":\n    print(\"welcome\")\nelif user == \"mia\":\n    print(\"wrong password\")\nelse:\n    print(\"unknown user\")",
  "why": "Each `elif` can rely on the tests above it. At `elif user == \"mia\"` you already know the password was wrong.",
  "tests": [
   {
    "set": {},
    "out": "wrong password\n"
   },
   {
    "set": {
     "password": "\"cobra7\""
    },
    "out": "welcome\n"
   },
   {
    "set": {
     "password": "\"cobra7\"",
     "attempts": "3"
    },
    "out": "locked\n"
   },
   {
    "set": {
     "user": "\"ken\"",
     "password": "\"cobra7\""
    },
    "out": "unknown user\n"
   }
  ]
 }
];
