/* Authored quiz bank — Web Studio · JavaScript: Decisions and loops. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['js-intermediate'] = [
  { type: 'mcq', ask: 'What does this show?', code: 'const temperature = 20;\nif (temperature > 20) {\n  console.log("Warm");\n} else {\n  console.log("Cool");\n}',
    options: ['Cool', 'Warm', 'Both words', 'Nothing'], answer: 0, html: false,
    why: '20 is not greater than 20, so the <code>else</code> path runs.' },
  { type: 'mcq', ask: 'What is list.length at the end?', code: 'const list = ["a", "b"];\nlist.push("c");',
    options: ['3', '2', '4', 'An error'], answer: 0, html: false,
    why: '<code>push</code> adds one item at the end. A <code>const</code> array can still change what is inside it.' },
  { type: 'mcq', ask: 'What is n when the loop ends?', code: 'let n = 1;\nwhile (n < 20) {\n  n = n * 3;\n}',
    options: ['27', '9', '20', '18'], answer: 0, html: false,
    why: 'n is 1, 3, 9, 27. At 27 the question is false, so the loop stops there.' },
  { type: 'mcq', ask: 'Which line gives a whole number from 1 to 10?',
    options: ['Math.floor(Math.random() * 10) + 1', 'Math.random() * 10', 'Math.floor(Math.random() * 10)', 'Math.random(1, 10)'], answer: 0, html: false,
    why: 'Rounding down gives 0 to 9, and adding 1 moves that to 1 to 10. <code>Math.random</code> takes no limits.' },
  { type: 'mcq', ask: 'What is wrong with if (name = "Mina")?',
    options: ['It stores "Mina" and does not compare', 'Names cannot be compared', 'It needs single quotes', 'It needs an else'], answer: 0, html: false,
    why: 'One equals sign gives name a new value. Use <code>===</code> to compare.' },
  { type: 'fill', ask: 'Show every book in the list.', code: 'for (let i = {{1}}; i < books.{{2}}; i++) {\n  console.log(books[{{3}}]);\n}',
    blanks: ['0', 'length', 'i'] },
  { type: 'fill', ask: 'Give a discount to students and to people over 65.', code: '{{1}} (student {{2}} age > 65) {\n  price = 5;\n}',
    blanks: ['if', '||'] },
  { type: 'match', ask: 'Match each tool to its job',
    pairs: { 'if': 'choose a path', 'array': 'keep many values in order', 'for': 'repeat a known number of times', 'while': 'repeat until something changes' } }
];
