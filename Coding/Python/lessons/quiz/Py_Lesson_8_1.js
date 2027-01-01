/* Authored quiz bank — Lesson 8.1 · Why objects. Format: _lib/quiz/README.md
   sec = the lesson section a question comes from (#s1…#s8), used by the lesson check. */
window.CP_QUIZ_BANK = [
  { type: "mcq", sec: 5, ask: "What does this print?", code: "a = []\nb = []\nprint(type(a) is type(b), a is b)", options: ["True False", "True True", "False False", "False True"], answer: 0, html: false, why: "Same class, but two separate objects." },
  { type: "mcq", sec: 3, ask: "What does this print?", code: "class Stock:\n    def __init__(self, amount):\n        self.amount = amount\n\na = Stock(5)\nb = Stock(8)\na.amount = 1\nprint(a.amount, b.amount)", options: ["1 8", "1 1", "5 8", "1 5"], answer: 0, html: false, why: "Each instance keeps its own values." },
  { type: "mcq", sec: 2, ask: "What is an instance?", options: ["One object made from a class", "Another word for a class", "A function inside a class", "A copy of the program"], answer: 0, html: false, why: "<code>list</code> is a class, and <code>[1, 2]</code> is one instance of it." },
  { type: "mcq", sec: 4, ask: "Which of these should be a plain function?", options: ["Turn centimetres into inches", "An enemy with a position and health", "A bank account with a balance", "A quiz with questions and a score"], answer: 0, html: false, why: "It has one job and nothing to remember." },
  { type: "mcq", sec: 6, ask: "What is the best sign that you need a class?", options: ["The same few values go into many functions", "The file is longer than 100 lines", "You use a loop inside a loop", "The program has more than one function"], answer: 0, html: false, why: "Values that always travel together want to be one thing." },
  { type: "fill", sec: 3, ask: "Make a stock and take some out.", code: "bolts = {{1}}(\"bolts\", 40)\nbolts.{{2}}(15)\nprint(bolts.amount)   # 25", blanks: ["Stock", "take"] },
  { type: "match", sec: 2, ask: "Match each object to something it can do", pairs: {"a string": "upper()", "a list": "append(4)", "a path": "exists()", "a Counter": "most_common()"} }
];
window.CP_QUIZ_BANK.vary = 'vary/Py_Lesson_8_1.js';   // questions that change each time
