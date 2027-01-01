/* made by tools/gen_topic_problems.py: change the problems there */
window.NB_PROBLEMS = [
 {
  "id": "file-name",
  "level": "Easy",
  "title": "Make a file name",
  "ask": "Turn `title` into a file name: no spaces at the ends, small letters only, and `_` in place of each space. Print it. Here it is `my_holiday_photos`.",
  "start": "title = \"  My Holiday Photos \"",
  "hint": "`strip()`, `lower()` and `replace()` each give back a new string, so you can write them one after the other.",
  "answer": "title = \"  My Holiday Photos \"\n\nprint(title.strip().lower().replace(\" \", \"_\"))",
  "why": "`strip()` comes before `replace()`. The other way round, the spaces at the ends also become `_`.",
  "tests": [
   {
    "set": {},
    "out": "my_holiday_photos\n"
   },
   {
    "set": {
     "title": "\"Trip Plan\""
    },
    "out": "trip_plan\n"
   },
   {
    "set": {
     "title": "\" A  B \""
    },
    "out": "a__b\n"
   }
  ]
 },
 {
  "id": "initials",
  "level": "Easy",
  "title": "Initials",
  "ask": "`name` is a first name and a last name. Print the two first letters as capitals. Here that is `AL`.",
  "start": "name = \"ada lovelace\"",
  "hint": "`name.split()` gives a list with the two words. `[0]` on a word gives its first letter.",
  "answer": "name = \"ada lovelace\"\n\nfirst, last = name.split()\nprint((first[0] + last[0]).upper())",
  "why": "`split()` with nothing in the brackets cuts at spaces.",
  "tests": [
   {
    "set": {},
    "out": "AL\n"
   },
   {
    "set": {
     "name": "\"Ravi Shah\""
    },
    "out": "RS\n"
   }
  ]
 },
 {
  "id": "receipt-line",
  "level": "Medium",
  "title": "Receipt line",
  "ask": "Print one line with the item, the quantity and the total. The total always has two decimals. Here the line is `rice x 3 = 1351.50`.",
  "start": "item = \"rice\"\nprice = 450.5\nquantity = 3",
  "hint": "In an f-string, `:.2f` after a value shows it with two decimals: `{total:.2f}`.",
  "answer": "item = \"rice\"\nprice = 450.5\nquantity = 3\n\ntotal = price * quantity\nprint(f\"{item} x {quantity} = {total:.2f}\")",
  "why": "Without `:.2f` Python prints 1351.5. The format changes only how the number looks, not its value.",
  "tests": [
   {
    "set": {},
    "out": "rice x 3 = 1351.50\n"
   },
   {
    "set": {
     "item": "\"milk\"",
     "price": "210",
     "quantity": "2"
    },
    "out": "milk x 2 = 420.00\n"
   }
  ]
 },
 {
  "id": "palindrome",
  "level": "Medium",
  "title": "Same both ways",
  "ask": "Print `yes` if the word reads the same from both ends. Print `no` if it does not. Capital and small letters count as the same.",
  "start": "word = \"Level\"",
  "hint": "`word[::-1]` is the word backwards. Make the letters small before you compare.",
  "answer": "word = \"Level\"\n\nsmall = word.lower()\nif small == small[::-1]:\n    print(\"yes\")\nelse:\n    print(\"no\")",
  "why": "Without `lower()`, `Level` and `leveL` are different strings.",
  "tests": [
   {
    "set": {},
    "out": "yes\n"
   },
   {
    "set": {
     "word": "\"Python\""
    },
    "out": "no\n"
   },
   {
    "set": {
     "word": "\"noon\""
    },
    "out": "yes\n"
   }
  ]
 },
 {
  "id": "longest-word",
  "level": "Hard",
  "title": "The longest word",
  "ask": "Print the longest word in `sentence` and its length. If two words are equally long, take the first one. Here it is `powerful 8`.",
  "start": "sentence = \"python is powerful and easy to read\"",
  "hint": "You need a loop over `sentence.split()`. Keep the longest word so far in a variable that starts as an empty string.",
  "answer": "sentence = \"python is powerful and easy to read\"\n\nlongest = \"\"\nfor word in sentence.split():\n    if len(word) > len(longest):\n        longest = word\nprint(longest, len(longest))",
  "why": "With `>` a word of the same length does not replace the first one. With `>=` you would get the last one.",
  "tests": [
   {
    "set": {},
    "out": "powerful 8\n"
   },
   {
    "set": {
     "sentence": "\"one two six\""
    },
    "out": "one 3\n"
   },
   {
    "set": {
     "sentence": "\"a bb ccc dd\""
    },
    "out": "ccc 3\n"
   }
  ]
 }
];
