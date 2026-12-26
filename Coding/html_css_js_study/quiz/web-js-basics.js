/* Authored quiz bank — Web Studio · JavaScript: Variables and functions. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['js-basics'] = [
  { type: 'mcq', ask: 'What does this show in the console?', code: 'let page = 3;\npage = page + 2;\nconsole.log(page);',
    options: ['5', '3', '32', 'An error'], answer: 0, html: false,
    why: 'The right side is worked out first with the old value, then stored under the same name.' },
  { type: 'mcq', ask: 'What is in line?', code: 'const line = "Page " + 4 + 1;',
    options: ['"Page 41"', '"Page 5"', '5', 'An error'], answer: 0, html: false,
    why: 'It works from the left. <code>"Page " + 4</code> is already text, so the 1 is joined too. Brackets around <code>(4 + 1)</code> would add first.' },
  { type: 'mcq', ask: 'Which name is not allowed?',
    options: ['2ndBook', 'bookTwo', '_book', 'book2'], answer: 0, html: false,
    why: 'A name cannot start with a digit. Digits are fine after the first character.' },
  { type: 'mcq', ask: 'How can you tell that a whole number n is even?',
    options: ['n % 2 is 0', 'n / 2 is 0', 'n % 2 is 1', 'n - 2 is 0'], answer: 0, html: false,
    why: 'An even number leaves no remainder when it is divided by 2.' },
  { type: 'mcq', ask: 'What does "Reading".slice(0, 4) give?',
    options: ['"Read"', '"Readi"', '"ding"', '"R"'], answer: 0, html: false,
    why: 'It starts at position 0 and stops before position 4, so you get four characters.' },
  { type: 'fill', ask: 'Write a function that returns the area.', code: '{{1}} area(width, height) {\n  {{2}} width * {{3}};\n}',
    blanks: ['function', 'return', 'height'] },
  { type: 'fill', ask: 'Read a box as a number and add one.', code: 'const pages = {{1}}(box.value);\nconst next = pages {{2}} 1;',
    blanks: ['Number', '+'] },
  { type: 'match', ask: 'Match each word to its meaning',
    pairs: { 'parameter': 'the name that receives a value', 'argument': 'the value you pass in', 'return': 'hands the answer back', 'string': 'text in quotes' } }
];
