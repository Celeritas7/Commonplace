/* made by tools/gen_topic_problems.py: change the problems there */
window.NB_PROBLEMS = [
 {
  "id": "last-three",
  "level": "Easy",
  "title": "The last three",
  "ask": "Print a list with the last three scores.",
  "start": "scores = [7, 3, 9, 8, 4, 10]",
  "hint": "A slice can count from the end: position -1 is the last item.",
  "answer": "scores = [7, 3, 9, 8, 4, 10]\n\nprint(scores[-3:])",
  "why": "`[-3:]` starts three from the end and has no stop, so it goes to the end of the list.",
  "tests": [
   {
    "set": {},
    "out": "[8, 4, 10]\n"
   },
   {
    "set": {
     "scores": "[1, 2, 3, 4]"
    },
    "out": "[2, 3, 4]\n"
   }
  ]
 },
 {
  "id": "no-repeats",
  "level": "Medium",
  "title": "No repeats",
  "ask": "Print a list with each name once, in the order the names first appear.",
  "start": "names = [\"Mia\", \"Ken\", \"Mia\", \"Ravi\", \"Ken\"]",
  "hint": "Start an empty list. Add a name only if it is not in that list yet.",
  "answer": "names = [\"Mia\", \"Ken\", \"Mia\", \"Ravi\", \"Ken\"]\n\nseen = []\nfor name in names:\n    if name not in seen:\n        seen.append(name)\nprint(seen)",
  "why": "`set(names)` also removes repeats, but a set does not keep the order.",
  "tests": [
   {
    "set": {},
    "out": "['Mia', 'Ken', 'Ravi']\n"
   },
   {
    "set": {
     "names": "[\"b\", \"a\", \"b\", \"a\", \"c\"]"
    },
    "out": "['b', 'a', 'c']\n"
   }
  ]
 },
 {
  "id": "pairs-to-dict",
  "level": "Medium",
  "title": "Pairs to a dictionary",
  "ask": "`pairs` is a list of tuples: a city and its temperature. Build a dictionary with the city as key and the temperature as value. Print it.",
  "start": "pairs = [(\"Tokyo\", 21), (\"Pune\", 33), (\"Oslo\", 9)]",
  "hint": "You can unpack a tuple in the loop: `for city, temp in pairs:`",
  "answer": "pairs = [(\"Tokyo\", 21), (\"Pune\", 33), (\"Oslo\", 9)]\n\ntemps = {}\nfor city, temp in pairs:\n    temps[city] = temp\nprint(temps)",
  "why": "`dict(pairs)` does the same in one step. The loop shows what happens inside.",
  "tests": [
   {
    "set": {},
    "out": "{'Tokyo': 21, 'Pune': 33, 'Oslo': 9}\n"
   },
   {
    "set": {
     "pairs": "[(\"Lima\", 18), (\"Cairo\", 30)]"
    },
    "out": "{'Lima': 18, 'Cairo': 30}\n"
   }
  ]
 },
 {
  "id": "basket-total",
  "level": "Medium",
  "title": "Basket total",
  "ask": "`prices` has the price of each item. Add up the price of everything in `basket` and print the total.",
  "start": "prices = {\"rice\": 450, \"milk\": 210, \"eggs\": 280}\nbasket = [\"milk\", \"rice\", \"milk\"]",
  "hint": "Loop over the basket, not over the prices. `prices[item]` looks up one price.",
  "answer": "prices = {\"rice\": 450, \"milk\": 210, \"eggs\": 280}\nbasket = [\"milk\", \"rice\", \"milk\"]\n\ntotal = 0\nfor item in basket:\n    total += prices[item]\nprint(total)",
  "why": "Milk is in the basket twice, so its price is added twice.",
  "tests": [
   {
    "set": {},
    "out": "870\n"
   },
   {
    "set": {
     "basket": "[\"eggs\"]"
    },
    "out": "280\n"
   },
   {
    "set": {
     "basket": "[]"
    },
    "out": "0\n"
   }
  ]
 },
 {
  "id": "word-count",
  "level": "Hard",
  "title": "Count the words",
  "ask": "Count how many times each word appears. Print one line per word, in the order the words first appear. The first line here is `red 2`.",
  "start": "words = [\"red\", \"blue\", \"red\", \"green\", \"blue\", \"blue\"]",
  "hint": "Use a dictionary: the word is the key, the count is the value. `counts.get(word, 0)` gives 0 for a new word.",
  "answer": "words = [\"red\", \"blue\", \"red\", \"green\", \"blue\", \"blue\"]\n\ncounts = {}\nfor word in words:\n    counts[word] = counts.get(word, 0) + 1\nfor word, count in counts.items():\n    print(word, count)",
  "why": "`counts[word] += 1` alone raises a KeyError for a new word, because it has no value yet. A dictionary keeps the order in which you added the keys.",
  "tests": [
   {
    "set": {},
    "out": "red 2\nblue 3\ngreen 1\n"
   },
   {
    "set": {
     "words": "[\"a\", \"a\", \"b\"]"
    },
    "out": "a 2\nb 1\n"
   }
  ]
 }
];
