/* Authored quiz bank — Lesson 8.3 · Methods and state. Format: _lib/quiz/README.md
   sec = the lesson section a question comes from (#s1…#s8), used by the lesson check. */
window.CP_QUIZ_BANK = [
  { type: "mcq", sec: 5, ask: "What does this print?", code: "class Box:\n    def is_full(self):\n        return False\n\nb = Box()\nprint(\"full\" if b.is_full else \"room\")", options: ["full", "room", "False", "TypeError"], answer: 0, html: false, why: "No brackets, so the method is never called, and a method counts as true." },
  { type: "mcq", sec: 1, ask: "What does this print?", code: "class Quiz:\n    def result():\n        return 1\n\nprint(Quiz().result())", options: ["TypeError", "1", "None", "NameError"], answer: 0, html: false, why: "The object is passed as the first value, and there is no <code>self</code> to take it." },
  { type: "mcq", sec: 3, ask: "What does this print?", code: "class Count:\n    def __init__(self):\n        self.n = 0\n    def up(self):\n        self.n += 1\n\nc = Count()\nc.up()\nc.up()\nprint(c.n, c.up())", options: ["2 None", "2 3", "3 None", "0 None"], answer: 0, html: false, why: "<code>c.n</code> is read before the third call, and <code>up</code> returns nothing." },
  { type: "mcq", sec: 2, ask: "What does Python do with <code>bolts.take(5)</code>?", options: ["Stock.take(bolts, 5)", "Stock.take(5)", "take(5, Stock)", "bolts = take(5)"], answer: 0, html: false, why: "The object before the dot goes in first." },
  { type: "mcq", sec: 3, ask: "Why change <code>amount</code> only through methods?", options: ["Then the checks always run", "It is faster", "Python does not allow anything else", "It uses less memory"], answer: 0, html: false, why: "One way in means one place for the rule." },
  { type: "fill", sec: 3, ask: "One method uses another.", code: "def take(self, n):\n    if not {{1}}.has(n):\n        {{2}} ValueError(\"not enough\")\n    self.amount -= n", blanks: ["self", "raise"] },
  { type: "match", sec: 6, ask: "Match the message to the likely cause", pairs: {"takes 0 positional arguments but 1 was given": "self is missing in the brackets", "name 'answer' is not defined": "self. is missing inside the method", "no attribute 'question'": "the attribute is spelled in two ways"} }
];
window.CP_QUIZ_BANK.vary = 'vary/Py_Lesson_8_3.js';   // questions that change each time
