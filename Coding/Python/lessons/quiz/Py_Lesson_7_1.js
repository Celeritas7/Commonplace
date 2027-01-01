/* Authored quiz bank — Lesson 7.1 · random. Format: _lib/quiz/README.md
   sec = the lesson section a question comes from (#s1…#s8), used by the lesson check. */
window.CP_QUIZ_BANK = [
  { type: "mcq", sec: 3, ask: "What does this print?", code: "import random\nrandom.seed(5)\na = random.random()\nrandom.seed(5)\nprint(a == random.random())", options: ["True", "False", "None", "It is different each time"], answer: 0, html: false, why: "The same seed goes back to the same place." },
  { type: "mcq", sec: 5, ask: "What does this print?", code: "import random\ncards = [1, 2, 3]\nprint(random.shuffle(cards))", options: ["None", "The list in a new order", "[1, 2, 3]", "TypeError"], answer: 0, html: false, why: "<code>shuffle</code> changes the list in place and returns nothing." },
  { type: "mcq", sec: 2, ask: "Which one draws three winners so that nobody wins twice?", options: ["random.sample(names, 3)", "random.choices(names, k=3)", "random.choice(names, 3)", "random.shuffle(names, 3)"], answer: 0, html: false, why: "<code>choices</code> puts each name back before the next draw." },
  { type: "mcq", sec: 2, ask: "Which numbers can <code>random.randint(1, 6)</code> give?", options: ["1, 2, 3, 4, 5 and 6", "1, 2, 3, 4 and 5", "0, 1, 2, 3, 4 and 5", "Any decimal from 1 to 6"], answer: 0, html: false, why: "Unlike <code>range</code>, both ends count." },
  { type: "mcq", sec: 6, ask: "What should you use to make a password?", options: ["The secrets module", "random with no seed", "random with a very large seed", "random.shuffle on the alphabet"], answer: 0, html: false, why: "Numbers from <code>random</code> can be worked out by someone who sees enough of them." },
  { type: "fill", sec: 3, ask: "A private generator, so other code cannot disturb it.", code: "rng = random.{{1}}(7)\nwinners = rng.{{2}}(names, 3)   # three different names", blanks: ["Random", "sample"] },
  { type: "match", sec: 2, ask: "Match each function to what it picks", pairs: {"random()": "a decimal from 0 up to 1", "uniform(10, 20)": "a decimal between two numbers", "randint(1, 6)": "a whole number, both ends included", "choice(items)": "one item from a list"} }
];
window.CP_QUIZ_BANK.vary = 'vary/Py_Lesson_7_1.js';   // questions that change each time
