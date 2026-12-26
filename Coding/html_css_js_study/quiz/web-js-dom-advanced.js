/* Authored quiz bank — Web Studio · JavaScript: Keys and callbacks. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['js-dom-advanced'] = [
  { type: 'mcq', ask: 'What is a callback?',
    options: ['A function handed over to be called later', 'A function that calls itself', 'An error message', 'A button that was pressed'], answer: 0, html: false,
    why: 'You give the function by its name. The browser, or another function, calls it when the time comes.' },
  { type: 'mcq', ask: 'What does this show?', code: 'function twice(action) {\n  action();\n  action();\n}\ntwice(() => console.log("Hi"));',
    options: ['Hi, two times', 'Hi, once', 'Nothing', 'An error'], answer: 0, html: false,
    why: '<code>twice</code> receives a function and calls it two times, so it is a higher-order function.' },
  { type: 'mcq', ask: 'How do you read the attribute data-sound="owl" from a button?',
    options: ['button.dataset.sound', 'button.sound.data', 'button.data("sound")', 'dataset.button.sound'], answer: 0, html: false,
    why: 'Every <code>data-</code> attribute appears in <code>dataset</code> under the rest of its name.' },
  { type: 'mcq', ask: 'What does this show?', code: 'const cat = {\n  name: "Miso",\n  speak: function () { return "Meow"; }\n};\nconsole.log(cat.speak());',
    options: ['Meow', 'Miso', 'undefined', 'The function’s code'], answer: 0, html: false,
    why: '<code>speak</code> is a method. The brackets call it, and it returns "Meow".' },
  { type: 'mcq', ask: 'A page listens for the key "a". It ignores a press with Caps Lock on. Why?',
    options: ['event.key is then "A"', 'Caps Lock turns the keyboard off', 'keydown skips letters', 'The page must reload'], answer: 0, html: false,
    why: 'Capital and small letters are different text. <code>event.key.toLowerCase()</code> covers both.' },
  { type: 'fill', ask: 'Listen for a press of Enter anywhere on the page.', code: 'document.addEventListener("{{1}}", (event) => {\n  if (event.{{2}} === "Enter") {\n    send();\n  }\n});',
    blanks: ['keydown', 'key'] },
  { type: 'fill', ask: 'Choose by exact value, with a fallback.', code: '{{1}} (day) {\n  case "Sunday":\n    text = "Closed";\n    {{2}};\n  {{3}}:\n    text = "Open";\n}',
    blanks: ['switch', 'break', 'default'] },
  { type: 'match', ask: 'Match each word to its meaning',
    pairs: { 'property': 'a named fact in an object', 'method': 'a function inside an object', 'event object': 'tells you what happened', 'setTimeout': 'calls a function after a wait' } }
];
