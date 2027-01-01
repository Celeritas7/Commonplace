/* Authored quiz bank — Lesson 7.2 · math. Format: _lib/quiz/README.md
   sec = the lesson section a question comes from (#s1…#s8), used by the lesson check. */
window.CP_QUIZ_BANK = [
  { type: "mcq", sec: 5, ask: "What does this print?", code: "print(round(0.5), round(1.5), round(2.5))", options: ["0 2 2", "1 2 3", "0 1 2", "1 2 2"], answer: 0, html: false, why: "An exact half goes to the even neighbour." },
  { type: "mcq", sec: 2, ask: "What does this print?", code: "import math\nprint(math.floor(-2.7), int(-2.7))", options: ["-3 -2", "-2 -3", "-3 -3", "-2 -2"], answer: 0, html: false, why: "<code>floor</code> goes down, and <code>int</code> goes towards zero. They differ below zero." },
  { type: "mcq", sec: 6, ask: "What does this print?", code: "print(int(0.29 * 100))", options: ["28", "29", "29.0", "30"], answer: 0, html: false, why: "The result is a hair under 29, and <code>int</code> cuts it off. Use <code>round</code>." },
  { type: "mcq", sec: 3, ask: "<code>math.sin(90)</code> gives about 0.89. Why not 1?", options: ["90 is taken as radians", "sin is only approximate", "It needs a float: 90.0", "sin and cos are swapped"], answer: 0, html: false, why: "Convert first: <code>math.sin(math.radians(90))</code>." },
  { type: "mcq", sec: 6, ask: "What is special about <code>nan</code>?", options: ["It is not equal to anything, not even itself", "It is the same as 0", "It is the same as None", "Adding it raises an error"], answer: 0, html: false, why: "Test for it with <code>math.isnan(x)</code>." },
  { type: "fill", sec: 3, ask: "Is <code>y</code> practically zero?", code: "if math.{{1}}(y, 0, {{2}}=1e-9):\n    print(\"zero\")", blanks: ["isclose", "abs_tol"] },
  { type: "match", sec: 2, ask: "Match each one to where it sends a number", pairs: {"math.floor": "down", "math.ceil": "up", "int": "towards zero", "round": "to the nearest"} }
];
window.CP_QUIZ_BANK.vary = 'vary/Py_Lesson_7_2.js';   // questions that change each time
