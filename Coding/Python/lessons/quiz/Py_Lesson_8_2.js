/* Authored quiz bank — Lesson 8.2 · Classes and __init__. Format: _lib/quiz/README.md
   sec = the lesson section a question comes from (#s1…#s8), used by the lesson check. */
window.CP_QUIZ_BANK = [
  { type: "mcq", sec: 5, ask: "What does this print?", code: "class Box:\n    items = []\n\na = Box()\nb = Box()\na.items.append(1)\nprint(len(b.items))", options: ["1", "0", "2", "AttributeError"], answer: 0, html: false, why: "There is only one list, on the class." },
  { type: "mcq", sec: 3, ask: "What does this print?", code: "class Part:\n    unit = \"g\"\n    def __init__(self, w):\n        self.w = w\n\np = Part(5)\nprint(p.w, p.unit)", options: ["5 g", "5 None", "AttributeError", "g 5"], answer: 0, html: false, why: "What is not on the object is looked up on the class." },
  { type: "mcq", sec: 2, ask: "What does this print?", code: "class Part:\n    def __init__(self, code):\n        code = code.upper()\n        self.code = code\n\nprint(Part(\"b-1\").code)", options: ["B-1", "b-1", "AttributeError", "None"], answer: 0, html: false, why: "The tidied value is put on the object in the last line." },
  { type: "mcq", sec: 6, ask: "What should <code>__init__</code> return?", options: ["Nothing", "self", "The new object", "A tuple of the values"], answer: 0, html: false, why: "It only fills in the object. Returning something raises TypeError." },
  { type: "mcq", sec: 2, ask: "The class has <code>def __init__(self, code, weight)</code>. How do you make a part?", options: ["Part(\"B-1\", 12)", "Part(self, \"B-1\", 12)", "Part.__init__(\"B-1\", 12)", "Part[\"B-1\", 12]"], answer: 0, html: false, why: "Python passes <code>self</code> for you." },
  { type: "fill", sec: 3, ask: "Keep the name, and start the followers at zero.", code: "class User:\n    def __init__({{1}}, name):\n        self.name = {{2}}\n        self.followers = 0", blanks: ["self", "name"] },
  { type: "match", sec: 2, ask: "Match each word to its meaning", pairs: {"class": "the plan", "instance": "one object made from it", "attribute": "a value kept on an object", "self": "the object being worked on"} }
];
window.CP_QUIZ_BANK.vary = 'vary/Py_Lesson_8_2.js';   // questions that change each time
