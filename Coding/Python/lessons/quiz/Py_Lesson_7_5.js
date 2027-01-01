/* Authored quiz bank — Lesson 7.5 · itertools. Format: _lib/quiz/README.md
   sec = the lesson section a question comes from (#s1…#s8), used by the lesson check. */
window.CP_QUIZ_BANK = [
  { type: "mcq", sec: 5, ask: "What does this print?", code: "from itertools import combinations\np = combinations(\"ABC\", 2)\nprint(len(list(p)), len(list(p)))", options: ["3 0", "3 3", "6 6", "0 3"], answer: 0, html: false, why: "The first <code>list()</code> uses them all up." },
  { type: "mcq", sec: 2, ask: "What does this print?", code: "from itertools import product\nprint(len(list(product([1, 2, 3], \"AB\"))))", options: ["6", "5", "3", "9"], answer: 0, html: false, why: "Three times two: one from each, in every way." },
  { type: "mcq", sec: 2, ask: "What does this print?", code: "from itertools import combinations, permutations\nprint(len(list(combinations(\"ABCD\", 2))), len(list(permutations(\"ABCD\", 2))))", options: ["6 12", "12 6", "6 6", "4 8"], answer: 0, html: false, why: "Permutations count both orders of each pair." },
  { type: "mcq", sec: 3, ask: "What does this print?", code: "from itertools import groupby\nprint([k for k, g in groupby(\"AABA\")])", options: ["['A', 'B', 'A']", "['A', 'B']", "['A', 'A', 'B', 'A']", "['B', 'A']"], answer: 0, html: false, why: "Only neighbours are joined, so sort first if you want one group for each key." },
  { type: "mcq", sec: 6, ask: "What should you do before <code>list(permutations(items))</code>?", options: ["Work out how many there will be", "Sort the items", "Set a random seed", "Close all open files"], answer: 0, html: false, why: "Ten items already have more than three million orders. <code>math.perm(10)</code> tells you." },
  { type: "fill", sec: 3, ask: "Take the first four numbers from a counter that never ends.", code: "from itertools import count, {{1}}\nprint(list(islice({{2}}(100, 5), 4)))", blanks: ["islice", "count"] },
  { type: "match", sec: 2, ask: "Match each tool to what it makes", pairs: {"product": "one from each list, in every way", "combinations": "groups where order is ignored", "permutations": "groups where every order counts", "chain": "several lists, one after the other"} }
];
window.CP_QUIZ_BANK.vary = 'vary/Py_Lesson_7_5.js';   // questions that change each time
