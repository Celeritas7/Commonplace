/* Variables, text, numbers and functions: course section 9. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="planner">\n  <h1>Reading planner</h1>\n  <label for="pages">Pages in the book</label>\n  <input type="number" id="pages" value="250">\n  <label for="per-day">Pages a day</label>\n  <input type="number" id="per-day" value="20">\n  <button id="plan" type="button">Make a plan</button>\n  <p id="result">Ready.</p>\n</main>';
  const css = '.planner {\n  max-width: 320px;\n}\n\nlabel, input {\n  display: block;\n  margin-bottom: 8px;\n}\n\n#result {\n  font-weight: bold;\n}';
  const js = body => '// Work out the plan. This is the function to finish.\nfunction makePlan(pages, perDay) {\n' + body + '}\n\n// Connect the page: read both boxes, call the function, show its answer.\ndocument.querySelector("#plan").addEventListener("click", () => {\n  const pages = Number(document.querySelector("#pages").value);\n  const perDay = Number(document.querySelector("#per-day").value);\n  document.querySelector("#result").textContent = makePlan(pages, perDay);\n});';

  window.WebStudioLessons.add('js-basics', {
    chapter: {
      file: 'js', name: 'JavaScript', short: 'Variables and functions', marker: 'class="planner"', focus: 'function makePlan',
      label: '08 / JAVASCRIPT BASICS', title: 'Name a value, then put it to work.',
      sampleTitle: 'Variables and functions',
      objective: 'Store values in variables, join text and do sums with them, and write a function that gives an answer back.',
      sourceNote: 'Follows the topic list of course Section 9 and was checked against MDN. There is no separate study book for this section, so its transcript has not been reviewed. The reading planner is an original example.',
      sources: [
        { label: 'MDN · let', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let' },
        { label: 'MDN · const', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/const' },
        { label: 'MDN · Addition and joining text', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Addition' },
        { label: 'MDN · Remainder', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Remainder' },
        { label: 'MDN · Functions', url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Functions' }
      ],
      taskTitle: 'Show the days.', taskText: 'In script.js, change the return line to return "Days: " + days; then run the preview and press Make a plan.',
      challengeTitle: 'Full days and pages left.', challengeText: 'Make the planner answer with whole days and the pages left over, such as Full days: 12 · Pages left: 10.',
      parts: [
        '<p>A book has 250 pages. You read 20 a day. When will you finish?</p><p>You can work that out once in your head. A program can do it for any book, as long as it knows which number is which.</p>' +
        codeBlock('const pages = 250;\nconst perDay = 20;\nconst days = pages / perDay;', 'script.js') +
        '<p>The names do the work here. <code>pages / perDay</code> says what it means. <code>250 / 20</code> does not.</p>' +
        principle('A variable is a name for a value. A function is a name for some work.') +
        '<p>In this chapter you finish a small reading planner.</p>',

        '<p>Make a name with <code>const</code> or <code>let</code>.</p>' +
        model([['const', 'The name keeps<br>this value'], ['let', 'The name may get<br>a new value later'], ['return', 'Hands an answer<br>back to the caller']]) +
        '<p>Start with <code>const</code>. Change it to <code>let</code> when you need to give the name a new value.</p>' +
        '<p>Every value has a <strong>type</strong>. Three come up all the time.</p><ul><li>A <strong>string</strong> is text, in quotes: <code>"Mina"</code>.</li><li>A <strong>number</strong> has no quotes: <code>250</code>.</li><li>A <strong>boolean</strong> is <code>true</code> or <code>false</code>.</li></ul>' +
        '<p>Names can hold letters, digits, <code>_</code> and <code>$</code>, but cannot start with a digit or contain a space. The habit in JavaScript is camelCase: <code>pagesLeft</code>.</p>',

        '<p>A function takes values in, works, and hands one back.</p>' +
        codeBlock('function makeGreeting(name) {\n  const text = "Hello, " + name;\n  return text;\n}\n\nmakeGreeting("Mina");  // "Hello, Mina"', 'script.js', false) +
        '<ol><li><code>name</code> is a <strong>parameter</strong>: an empty slot with a label.</li><li><code>"Mina"</code> is the <strong>argument</strong> that fills it.</li><li><code>+</code> joins two pieces of text.</li><li><code>return</code> hands the answer back and ends the function.</li></ol><p>Writing a function does not run it. Calling it does, with <code>()</code>.</p><p>With numbers you have <code>+</code>, <code>-</code>, <code>*</code>, <code>/</code> and one more: <code>%</code>, the <strong>remainder</strong>.</p>' +
        codeBlock('250 / 20   // 12.5\n250 % 20   // 10, what is left after 12 full days\n\n"Mina".length        // 4\n"Mina".slice(0, 1)   // "M"\n"Mina".toUpperCase() // "MINA"', 'script.js', false) +
        '<p><code>slice(0, 1)</code> starts at position 0 and stops before position 1. Counting starts at zero.</p>',

        '<p>This lesson has its own page. The last lines of its script connect the button to your function; events are the subject of a later chapter. You only change <code>makePlan</code>.</p>' +
        task('Show the days.', 'Change the line <code>return "Not worked out yet.";</code> to <code>return "Days: " + days;</code>. Run the preview and press Make a plan.') +
        '<p>You should see <code>Days: 12.5</code>. Change the boxes and press again: the same function answers for another book.</p><p>To look at a value while you work, add <code>console.log(days);</code> above the return line. It prints in the Console under the result.</p>',

        '<p>The value in a text box is always a string, even when it looks like a number.</p>' +
        codeBlock('const fromBox = "20";\nconst total = fromBox + 5;', 'script.js', false) + '<p><strong>What is in <code>total</code>?</strong></p>',

        '<h3>Adding text by accident</h3>' + codeBlock('"20" + 5          // "205"\nNumber("20") + 5  // 25', 'script.js', false) +
        '<p>If either side of <code>+</code> is a string, JavaScript joins instead of adding. Turn the text into a number first.</p>' +
        '<h3>Forgetting return</h3><p>Without <code>return</code>, the function still does its work but answers <code>undefined</code>. <code>console.log</code> shows a value to you. It does not hand it back.</p>' +
        '<h3>Changing a const</h3><p><code>const count = 0;</code> followed by <code>count = 1;</code> stops with an error. Use <code>let</code> for a name that changes.</p>' +
        '<h3>Losing capital letters</h3><p><code>perDay</code> and <code>perday</code> are two different names. A name you never made gives “is not defined”.</p>',

        '<p>“12.5 days” is not how anyone talks. Say it as whole days and the pages that are left.</p>' +
        task('A plan in whole days', 'Make 250 pages at 20 a day show <code>Full days: 12 · Pages left: 10</code>. It should work for other numbers too.', 'challenge') +
        hint('Give me a hint', '<p>Find the leftover pages first, with <code>%</code>. Take them away from <code>pages</code>, and what remains divides evenly.</p>') +
        hint('Show one possible function', codeBlock('function makePlan(pages, perDay) {\n  const left = pages % perDay;\n  const days = (pages - left) / perDay;\n  return "Full days: " + days + " · Pages left: " + left;\n}', 'script.js', false)) +
        '<p>Try 90 pages at 30 a day. Nothing should be left.</p>',

        '<ul><li><code>const</code> names a value that stays. <code>let</code> names one that changes.</li><li>Quotes make text. <code>+</code> joins text but adds numbers, so check which you have.</li><li><code>%</code> gives what is left after dividing.</li><li>A function takes arguments in through its parameters and gives one answer back with <code>return</code>.</li></ul>' +
        principle('When a result looks wrong, print the value and check its type before you change the sum.') +
        '<p>Soon your programs will also choose what to do. For now, they can remember and calculate.</p>'
      ],
      prediction: { options: ['25', '"205"', 'An error'], answer: 1, correct: 'Yes. One side is text, so + joins them: "20" and "5" make "205".', wrong: 'Look at the quotes around 20. When one side is text, + does not add.' },
      quiz: [
        { q: 'A score goes up during a game. How should you make it?', a: ['const score = 0;', 'let score = 0;', 'score: 0;'], correct: 1, why: 'The name will get new values, so it needs let. A const cannot be given a new value.' },
        { q: 'What is 17 % 5?', a: ['2', '3.4', '3'], correct: 0, why: '5 goes into 17 three times, which is 15. The remainder is 2.' },
        { q: 'What does "3" + 4 give?', a: ['7', 'An error', '"34"'], correct: 2, why: 'One side is a string, so + joins. Use Number("3") + 4 to get 7.' },
        { q: 'function double(n) { n * 2; } What does double(4) give back?', a: ['undefined', '8', '4'], correct: 0, why: 'The sum is worked out but never returned. It needs return n * 2.' },
        { q: 'In makePlan(250, 20), what are 250 and 20?', a: ['Parameters', 'Arguments', 'Strings'], correct: 1, why: 'Arguments are the values you pass in. Parameters are the names that receive them.' }
      ]
    },

    drills: {
      match: { ask: 'What type is each value?', choices: ['String', 'Number', 'Boolean'],
        rows: [{ term: '"250"', answer: 0 }, { term: '250', answer: 1 }, { term: 'true', answer: 2 }, { term: '"true"', answer: 0 }],
        why: 'Quotes decide. Anything inside them is text, even digits or the word true.' },
      drills: [
        { name: 'const-or-let', title: 'const stays, let changes',
          concept: 'Use <code>const</code> until the name needs a <b>new value</b>. Then use <code>let</code>.',
          d1: { kind: 'Fill the blank', ask: 'Keep the title fixed and let the page number move.', code: '{{1}} title = "The Night Sky";\n{{2}} page = 1;\npage = page + 1;',
            blanks: [{ a: 'const', lures: ['return'] }, { a: 'let', lures: ['number'] }],
            why: '<code>page</code> gets a new value on the last line, so it cannot be a <code>const</code>.' },
          d2: { kind: 'Spot the bug', ask: 'This stops with an error. Why?', code: 'const pagesRead = 0;\npagesRead = 20;',
            options: ['A const cannot be given a new value.', '20 needs quotes.', 'pagesRead is too long.'], answer: 0,
            why: 'Make it with <code>let</code>, because it is going to change.' } },
        { name: 'text-or-number', title: 'Is it text or a number?',
          concept: '<code>+</code> adds two numbers. If either side is <b>text</b>, it joins them.',
          d1: { kind: 'Fill the blank', ask: 'Turn the text into a number, then show it in a sentence.', code: 'const pages = {{1}}("250");\nconst line = {{2}} + pages;',
            blanks: [{ a: 'Number', lures: ['String'] }, { a: '"Pages: "', lures: ['Pages:'] }],
            why: '<code>Number</code> gives a real 250. The words need quotes, or JavaScript reads them as names.' },
          d2: { kind: 'Spot the bug', ask: 'Two boxes hold "10" and "15". The total shows 1015. Why?', code: 'const total = first.value + second.value;',
            options: ['The boxes are in the wrong order.', 'A box’s value is text, so + joined them.', 'total should be a let.'], answer: 1,
            why: 'Wrap each value in <code>Number( )</code> before adding.' } },
        { name: 'return-the-answer', title: 'return hands the answer back',
          concept: 'A function’s answer is whatever it <b>returns</b>. No return means <code>undefined</code>.',
          d1: { kind: 'Fill the blank', ask: 'Write a function that gives back the pages left.', code: '{{1}} pagesLeft(total, read) {\n  {{2}} total - {{3}};\n}',
            blanks: [{ a: 'function', lures: ['const'] }, { a: 'return', lures: ['console.log'] }, { a: 'read', lures: [] }],
            why: 'The parameters arrive as <code>total</code> and <code>read</code>, and <code>return</code> sends the difference back.' },
          d2: { kind: 'Spot the bug', ask: 'The page shows "undefined". Why?', code: 'function days(pages) {\n  console.log(pages / 20);\n}\nresult.textContent = days(200);',
            options: ['200 is too big.', 'pages needs quotes.', 'It prints the answer but does not return it.'], answer: 2,
            why: 'The Console shows 10, but the caller gets nothing. Use <code>return pages / 20;</code>.' } }
      ]
    },

    exercise: {
      id: 'js-reading-plan', title: 'Plan in whole days',
      goal: 'Finish makePlan in script.js. 250 pages at 20 a day must show Full days: 12 · Pages left: 10. The answer must work for other numbers too.',
      hints: [
        'pages % perDay gives the pages that are left after the full days. Store it in a const called left.',
        'Take left away from pages before you divide. (pages - left) / perDay is always a whole number.',
        'Return one string: "Full days: " + days + " · Pages left: " + left. Copy the dot in the middle from here.'
      ],
      starter: { html: html, css: css, js: js('  const days = pages / perDay;\n  return "Not worked out yet.";\n') },
      solution: { html: html, css: css, js: js('  const left = pages % perDay;\n  const days = (pages - left) / perDay;\n  return "Full days: " + days + " · Pages left: " + left;\n') },
      checks: [
        { id: 'ready', sel: '.planner #result', op: 'text', eq: 'Ready.', expect: 'Ready.', label: 'The page waits for the button', why: 'Keep the paragraph with id="result" and its first words. The answer should appear after a press.' },
        { id: 'first', sel: '.planner #result', op: 'text', run: [['type', '#pages', '250'], ['type', '#per-day', '20'], ['click', '#plan']], eq: 'Full days: 12 · Pages left: 10', expect: 'Full days: 12 · Pages left: 10', label: '250 pages at 20 a day', why: 'The remainder of 250 and 20 is 10. The other 240 pages are 12 full days.' },
        { id: 'even', sel: '.planner #result', op: 'text', run: [['type', '#pages', '90'], ['type', '#per-day', '30'], ['click', '#plan']], eq: 'Full days: 3 · Pages left: 0', expect: 'Full days: 3 · Pages left: 0', label: '90 pages at 30 a day', why: 'Nothing is left over, so the remainder is 0. Use the parameters, not fixed numbers.' },
        { id: 'short', sel: '.planner #result', op: 'text', run: [['type', '#pages', '15'], ['type', '#per-day', '40'], ['click', '#plan']], eq: 'Full days: 0 · Pages left: 15', expect: 'Full days: 0 · Pages left: 15', label: 'A book shorter than one day', why: '15 pages do not fill a day of 40, so all 15 are left.' }
      ],
      visualReview: 'Run the preview and try your own book. Check that the answer reads well. Zero pages a day has no sensible answer yet; handling that needs an if, which comes in the next chapter of the course.'
    }
  });
})();
