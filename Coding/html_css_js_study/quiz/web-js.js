/* Authored quiz bank — Web Studio · JavaScript: Make your page respond. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ.js; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {}).js = [
  { type: 'mcq', ask: 'The page loads and nobody clicks. What does the button show?', code: 'const button = document.querySelector("#counter");\nlet count = 0;\nbutton.addEventListener("click", () => {\n  count += 1;\n  button.textContent = "Clicks: " + count;\n});',
    options: ['Its original text from the HTML', 'Clicks: 1', 'Clicks: 0', 'Nothing: the button disappears'], answer: 0, html: false,
    why: 'Registering a listener does not run it. The function waits for a click, so the label stays as the HTML wrote it until then.' },
  { type: 'mcq', ask: 'Clicks change count, but the label never changes. What is missing?', code: 'button.addEventListener("click", () => {\n  count += 1;\n});',
    options: ['A line that writes count into button.textContent', 'A second addEventListener', 'Changing let to const', 'A CSS rule for the button'], answer: 0, html: false,
    why: 'Changing the number alone does not change the page. <code>textContent</code> writes the new value where the reader can see it.' },
  { type: 'mcq', ask: 'Why is count declared with let, not const?',
    options: ['Its value changes on every click', 'let is required inside functions', 'const cannot hold numbers', 'let saves the value after a reload'], answer: 0, html: false,
    why: '<code>let</code> allows the variable to be given a new value. <code>const button</code> keeps the same reference to the button, so it never changes.' },
  { type: 'mcq', ask: 'This script fails with an error on the first line. Which HTML would fix it?', code: 'const button = document.querySelector("#counter");\nbutton.addEventListener("click", () => {});',
    options: ['<button id="counter">Clicks: 0</button>', '<button class="counter">Clicks: 0</button>', '<counter>Clicks: 0</counter>', '<button>#counter</button>'], answer: 0, html: false,
    why: '<code>#counter</code> uses CSS selector syntax for an id, so it needs an element with <code>id="counter"</code>. A class would need <code>.counter</code>.' },
  { type: 'mcq', ask: 'After three clicks the label says Clicks: 3. You run the example again. What does it show?',
    options: ['Its starting label: the count is back at zero', 'Clicks: 3', 'Clicks: 4', 'Clicks: 6'], answer: 0, html: false,
    why: 'The count lives in memory. A fresh run starts it at zero again; keeping it would need separate storage logic.' },
  { type: 'fill', ask: 'Make each click add two and show the new value.', code: 'const button = document.{{1}}("#counter");\nlet count = 0;\nbutton.{{2}}("click", () => {\n  count += {{3}};\n  button.{{4}} = "Clicks: " + count;\n});',
    blanks: ['querySelector', 'addEventListener', '2', 'textContent'] },
  { type: 'fill', ask: 'Complete the rule.', text: 'count += 1 means count = count {{1}} 1.',
    blanks: ['+'] },
  { type: 'match', ask: 'Match each step to the code that does it',
    pairs: { 'Find the button': 'document.querySelector("#counter")', 'Wait for a click': 'button.addEventListener("click", …)', 'Change the value': 'count += 1', 'Show the value': 'button.textContent = "Clicks: " + count' } }
];
