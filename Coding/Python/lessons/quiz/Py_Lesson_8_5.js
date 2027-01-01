/* Authored quiz bank — Lesson 8.5 · The Quiz app. Format: _lib/quiz/README.md
   sec = the lesson section a question comes from (#s1…#s8), used by the lesson check. */
window.CP_QUIZ_BANK = [
  { type: "mcq", sec: 5, ask: "What does this print?", code: "class Quiz:\n    def __init__(self, qs):\n        self.qs = qs\n\nbank = [1, 2, 3]\na, b = Quiz(bank), Quiz(bank)\na.qs.pop()\nprint(len(b.qs))", options: ["2", "3", "0", "1"], answer: 0, html: false, why: "Both quizzes were given the same list." },
  { type: "mcq", sec: 3, ask: "What does this print?", code: "score = 0\nfor right in [True, False, True]:\n    score += right\nprint(score)", options: ["2", "3", "TypeError", "True"], answer: 0, html: false, why: "<code>True</code> counts as 1 and <code>False</code> as 0." },
  { type: "mcq", sec: 1, ask: "What does refactoring mean?", options: ["Changing how it is built, and not what it does", "Adding a new feature", "Making the program faster", "Starting again from nothing"], answer: 0, html: false, why: "The person using it should see no difference." },
  { type: "mcq", sec: 2, ask: "Where should <code>input()</code> go in the quiz program?", options: ["In one function outside the classes", "In Question", "In Quiz", "In every method that needs it"], answer: 0, html: false, why: "Then the classes can be tested without a keyboard." },
  { type: "mcq", sec: 6, ask: "Why move one method at a time, and run it after each?", options: ["If it breaks, you know which step did it", "Python only allows one change per run", "It uses less memory", "The tests need it"], answer: 0, html: false, why: "Small steps make the cause easy to find." },
  { type: "fill", sec: 3, ask: "The loop that plays the quiz.", code: "while quiz.{{1}}():\n    question = quiz.current()\n    given = {{2}}(question.text + \" \")\n    quiz.give(given)", blanks: ["has_next", "input"] },
  { type: "match", sec: 2, ask: "Match each part to what it knows", pairs: {"Question": "its text and its answer", "Quiz": "the list, the place and the score", "play()": "nothing; it talks to the person"} }
];
window.CP_QUIZ_BANK.vary = 'vary/Py_Lesson_8_5.js';   // questions that change each time
