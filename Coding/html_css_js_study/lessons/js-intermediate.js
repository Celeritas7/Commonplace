/* Decisions, arrays and loops: course section 10. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="goal">\n  <h1>300 pages this week</h1>\n  <label for="read">Pages read today</label>\n  <input type="number" id="read" value="40">\n  <button id="add" type="button">Add this day</button>\n  <button id="clear" type="button">Start again</button>\n  <p id="report">Nothing added yet.</p>\n</main>';
  const css = '.goal {\n  max-width: 320px;\n}\n\nlabel, input {\n  display: block;\n  margin-bottom: 8px;\n}\n\n#report {\n  font-weight: bold;\n}';
  const js = body => '// Every day you add goes into this list.\nlet days = [];\n\n// Add up the days and say how it is going. This is the function to finish.\nfunction makeReport(days) {\n' + body + '}\n\n// Connect the page: add a day or start again, then show the report.\ndocument.querySelector("#add").addEventListener("click", () => {\n  days.push(Number(document.querySelector("#read").value));\n  document.querySelector("#report").textContent = makeReport(days);\n});\ndocument.querySelector("#clear").addEventListener("click", () => {\n  days = [];\n  document.querySelector("#report").textContent = makeReport(days);\n});';

  window.WebStudioLessons.add('js-intermediate', {
    chapter: {
      file: 'js', name: 'JavaScript', short: 'Decisions and loops', marker: 'class="goal"', focus: 'function makeReport',
      label: '09 / JAVASCRIPT DECISIONS', title: 'Choose, collect and repeat.',
      sampleTitle: 'Decisions, arrays and loops',
      objective: 'Choose between paths with if, keep many values in one array, and go through them with a loop.',
      sourceNote: 'Follows the topic list of course Section 10 and was checked against MDN. There is no separate study book for this section, so its transcript has not been reviewed. The weekly reading goal is an original example. The course’s own challenges are not repeated here.',
      sources: [
        { label: 'MDN · if…else', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/if...else' },
        { label: 'MDN · Strict equality', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Strict_equality' },
        { label: 'MDN · Array', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array' },
        { label: 'MDN · for', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for' },
        { label: 'MDN · while', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/while' },
        { label: 'MDN · Math.random', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random' }
      ],
      taskTitle: 'Count the days.', taskText: 'In script.js, change the return line to return "Days added: " + days.length; then run the preview and add two days.',
      challengeTitle: 'Reach the goal.', challengeText: 'Add up every day, then say how many pages are left, or that the goal is met.',
      parts: [
        '<p>So far your programs do the same steps every time. Real ones have to decide, and they have to handle a list without knowing how long it is.</p>' +
        codeBlock('if (total >= 300) {\n  message = "Goal met";\n} else {\n  message = "Keep going";\n}', 'script.js') +
        '<p>Read it aloud and it is almost a sentence.</p>' +
        principle('An if chooses. An array collects. A loop repeats. Most programs are these three, put together.') +
        '<p>In this chapter you finish a page that tracks a weekly reading goal.</p>',

        '<p>An <code>if</code> asks a question whose answer is <code>true</code> or <code>false</code>.</p>' +
        model([['===', 'The same value<br>and the same type'], ['>=', 'Greater than<br>or equal to'], ['&&', 'Both must<br>be true'], ['||', 'At least one<br>must be true']]) +
        '<p>There are also <code>!==</code> (not the same), <code>&gt;</code>, <code>&lt;</code> and <code>&lt;=</code>. A <code>!</code> in front turns true into false.</p>' +
        '<p>An <strong>array</strong> keeps many values under one name, in order. The places are numbered from <strong>zero</strong>.</p>' +
        codeBlock('const days = [40, 25, 60];\n\ndays[0]       // 40, the first\ndays[2]       // 60, the third\ndays.length   // 3\ndays.push(30) // adds 30 at the end', 'script.js', false) +
        '<p>The last place is always <code>length - 1</code>.</p>',

        '<p>A <code>for</code> loop counts for you.</p>' +
        codeBlock('const days = [40, 25, 60];\nlet total = 0;\n\nfor (let i = 0; i < days.length; i++) {\n  total = total + days[i];\n}\n\ntotal  // 125', 'script.js') +
        '<ol><li><code>let i = 0</code> runs once, at the start.</li><li><code>i &lt; days.length</code> is asked before every turn. When it is false, the loop ends.</li><li>The lines in the braces run.</li><li><code>i++</code> adds 1 to <code>i</code>, and it asks again.</li></ol>' +
        '<p>Follow it by hand: <code>i</code> is 0, 1, 2, and <code>total</code> becomes 40, 65, 125.</p>' +
        '<p>A <code>while</code> loop has only the question. Use it when you do not know how many turns it will take.</p>' +
        codeBlock('let left = 100;\nlet daysNeeded = 0;\nwhile (left > 0) {\n  left = left - 30;\n  daysNeeded++;\n}\n// daysNeeded is 4', 'script.js', false) +
        '<p>With several cases, chain them. The first true one runs and the rest are skipped.</p>' +
        codeBlock('if (pages === 0) {\n  text = "A rest day";\n} else if (pages < 30) {\n  text = "A short read";\n} else {\n  text = "A good day";\n}', 'script.js', false),

        '<p>This lesson has its own page. Its script already keeps your days in an array, and adds one each time you press the button. You only change <code>makeReport</code>.</p>' +
        task('Count the days.', 'Change the return line to <code>return "Days added: " + days.length;</code>. Run the preview and press Add this day twice.') +
        '<p>You should see <code>Days added: 2</code>.</p><p>For something less predictable, <code>Math.random()</code> gives a number from 0 up to, but not including, 1. This turns it into a dice roll:</p>' +
        codeBlock('const dice = Math.floor(Math.random() * 6) + 1;', 'script.js', false) +
        '<p><code>* 6</code> stretches it, <code>Math.floor</code> cuts off the decimals to give 0 to 5, and <code>+ 1</code> makes that 1 to 6.</p>',

        '<p>Follow this one by hand.</p>' +
        codeBlock('const days = [10, 20, 30];\nlet total = 0;\n\nfor (let i = 1; i < days.length; i++) {\n  total = total + days[i];\n}', 'script.js', false) + '<p><strong>What is <code>total</code> at the end?</strong></p>',

        '<h3>One equals sign</h3>' + codeBlock('if (day = 7)    // puts 7 in day, always true\nif (day === 7)  // asks whether day is 7', 'script.js', false) +
        '<p>There is also <code>==</code>, which changes types before it compares, so <code>7 == "7"</code> is true. Use <code>===</code>.</p>' +
        '<h3>One step too far</h3><p><code>i &lt;= days.length</code> goes past the last place. <code>days[3]</code> of a three-item array is <code>undefined</code>, and adding it makes <code>NaN</code>, “not a number”.</p>' +
        '<h3>A loop that never ends</h3><p>If nothing in a <code>while</code> loop changes the question, it runs forever. The preview here stops it for you. An ordinary page would freeze.</p>' +
        '<h3>Resetting inside the loop</h3><p>Put <code>let total = 0;</code> <em>before</em> the loop. Inside, it starts again on every turn.</p>' +
        '<h3>Wrong order of questions</h3><p>If <code>pages &gt; 10</code> comes before <code>pages &gt; 100</code>, the second is never reached. Ask the strictest question first.</p>',

        '<p>Put a loop and an <code>if</code> together.</p>' +
        task('Reach the goal', 'Add up all the days. Below 300 pages, show <code>Total: 120 · 180 to go</code>. At 300 or more, show <code>Total: 300 · Goal met</code>.', 'challenge') +
        hint('Give me a hint', '<p>Do it in two steps. First the loop, and return only the total to check it. Then add the <code>if</code> after the loop.</p>') +
        hint('Show one possible function', codeBlock('function makeReport(days) {\n  let total = 0;\n  for (let i = 0; i < days.length; i++) {\n    total = total + days[i];\n  }\n  if (total >= 300) {\n    return "Total: " + total + " · Goal met";\n  } else {\n    return "Total: " + total + " · " + (300 - total) + " to go";\n  }\n}', 'script.js', false)) +
        '<p>Try exactly 300. The edge is where most mistakes hide.</p>',

        '<ul><li><code>if</code>, <code>else if</code> and <code>else</code> run one path. Compare with <code>===</code>.</li><li>An array keeps values in order, from place 0 to <code>length - 1</code>.</li><li>A <code>for</code> loop suits a known number of turns. A <code>while</code> loop runs until its question is false.</li><li>Start a total before the loop, and add to it inside.</li></ul>' +
        principle('Test the edges: an empty list, one item, and the exact number where the answer changes.') +
        '<p>Your code can now decide and repeat. In the next chapter it starts listening to the person using the page.</p>'
      ],
      prediction: { options: ['50', '60', '30'], answer: 0, correct: 'Yes. i starts at 1, so the first value, at place 0, is never added.', wrong: 'Look at where i starts. Which place holds the first value?' },
      quiz: [
        { q: 'What is in books[1] if books is ["Sea", "Sky", "Bread"]?', a: ['"Sea"', '"Sky"', '"Bread"'], correct: 1, why: 'Places are counted from zero, so 1 is the second item.' },
        { q: 'Which question asks whether count is exactly 5?', a: ['count = 5', 'count => 5', 'count === 5'], correct: 2, why: 'One equals sign stores a value. Three compare value and type.' },
        { q: 'How many times does for (let i = 0; i < 4; i++) run?', a: ['4', '3', '5'], correct: 0, why: 'i is 0, 1, 2 and 3. At 4 the question is false and the loop ends.' },
        { q: 'age is 12. What is age > 10 && age < 12?', a: ['true', 'false', '12'], correct: 1, why: '12 is not less than 12, and && needs both sides to be true.' },
        { q: 'What can Math.floor(Math.random() * 3) give?', a: ['1, 2 or 3', '0, 1, 2 or 3', '0, 1 or 2'], correct: 2, why: 'Math.random() never reaches 1, so times 3 stays below 3. Rounding down leaves 0, 1 or 2.' }
      ]
    },

    drills: {
      match: { ask: 'n is 5. Is each one true or false?', choices: ['true', 'false'],
        rows: [{ term: 'n >= 5', answer: 0 }, { term: 'n === "5"', answer: 1 }, { term: 'n > 1 && n < 5', answer: 1 }, { term: 'n < 3 || n > 4', answer: 0 }],
        why: '>= includes 5 itself. === also compares the type, and "5" is text. && needs both sides, || needs one.' },
      drills: [
        { name: 'pick-a-path', title: 'One path runs',
          concept: 'The browser asks from the top and runs the <b>first</b> path that is true.',
          d1: { kind: 'Fill the blank', ask: 'Say “Free” for children under 5 and “Ticket” for everyone else.', code: '{{1}} (age {{2}} 5) {\n  price = "Free";\n} {{3}} {\n  price = "Ticket";\n}',
            blanks: [{ a: 'if', lures: ['for'] }, { a: '<', lures: ['=', '>'] }, { a: 'else', lures: [] }],
            why: 'Someone who is exactly 5 is not under 5, so they go to <code>else</code>.' },
          d2: { kind: 'Spot the bug', ask: 'A score of 95 shows "Pass", never "Excellent". Why?', code: 'if (score > 50) {\n  text = "Pass";\n} else if (score > 90) {\n  text = "Excellent";\n}',
            options: ['95 is also over 50, so the first path runs.', 'else if needs three equals signs.', 'text must be a const.'], answer: 0,
            why: 'Ask about 90 first, then 50.' } },
        { name: 'count-from-zero', title: 'Lists start at zero',
          concept: 'The first item is at place <b>0</b> and the last at <b>length - 1</b>.',
          d1: { kind: 'Fill the blank', ask: 'Read the first guest, then add one more to the end.', code: 'const guests = ["Mina", "Leo"];\nconst first = guests[{{1}}];\nguests.{{2}}("Ada");',
            blanks: [{ a: '0', lures: ['1'] }, { a: 'push', lures: ['length'] }],
            why: 'Place 0 holds "Mina". <code>push</code> adds to the end, so the length becomes 3.' },
          d2: { kind: 'Spot the bug', ask: 'last is undefined. Why?', code: 'const songs = ["A", "B", "C"];\nconst last = songs[songs.length];',
            options: ['Songs must be numbers.', 'length is 3, but the last place is 2.', 'const cannot read an array.'], answer: 1,
            why: 'Use <code>songs[songs.length - 1]</code>.' } },
        { name: 'go-through-the-list', title: 'Add as you go',
          concept: 'Start the total <b>before</b> the loop. Add to it <b>inside</b>.',
          d1: { kind: 'Fill the blank', ask: 'Add up every price.', code: 'let total = 0;\nfor (let i = 0; i {{1}} prices.length; {{2}}) {\n  total = total + prices[{{3}}];\n}',
            blanks: [{ a: '<', lures: ['<='] }, { a: 'i++', lures: ['total++'] }, { a: 'i', lures: [] }],
            why: '<code>&lt;=</code> would take one step too many. <code>i</code> is the place to read on each turn.' },
          d2: { kind: 'Spot the bug', ask: 'The prices are 5, 6 and 7. The total comes out as 7. Why?', code: 'let total;\nfor (let i = 0; i < 3; i++) {\n  total = 0;\n  total = total + prices[i];\n}',
            options: ['The loop runs only once.', '5 and 6 are too small.', 'The total goes back to 0 on every turn.'], answer: 2,
            why: 'Only the last price survives. Move <code>total = 0</code> above the loop.' } }
      ]
    },

    exercise: {
      id: 'js-weekly-goal', title: 'Reach the goal',
      goal: 'Finish makeReport in script.js. Add up every day with a loop. Under 300 pages show Total: 120 · 180 to go. At 300 or more show Total: 300 · Goal met.',
      hints: [
        'Start with let total = 0; before the loop. The loop goes from i = 0 while i < days.length, and adds days[i] each time.',
        'After the loop, ask if (total >= 300). The equals part matters: exactly 300 meets the goal.',
        'The pages left are 300 - total. Put that sum in brackets when you join it to text: "Total: " + total + " · " + (300 - total) + " to go".'
      ],
      starter: { html: html, css: css, js: js('  return "Not worked out yet.";\n') },
      solution: { html: html, css: css, js: js('  let total = 0;\n  for (let i = 0; i < days.length; i++) {\n    total = total + days[i];\n  }\n  if (total >= 300) {\n    return "Total: " + total + " · Goal met";\n  } else {\n    return "Total: " + total + " · " + (300 - total) + " to go";\n  }\n') },
      checks: [
        { id: 'ready', sel: '.goal #report', op: 'text', eq: 'Nothing added yet.', expect: 'Nothing added yet.', label: 'The page waits for the first day', why: 'Keep the paragraph with id="report" and its first words. The report should appear after a press.' },
        { id: 'one', sel: '.goal #report', op: 'text', run: [['type', '#read', '120'], ['click', '#add']], eq: 'Total: 120 · 180 to go', expect: 'Total: 120 · 180 to go', label: 'One day of 120 pages', why: 'With one item the loop runs once. The pages left are 300 minus the total.' },
        { id: 'two', sel: '.goal #report', op: 'text', run: [['type', '#read', '79'], ['click', '#add']], eq: 'Total: 199 · 101 to go', expect: 'Total: 199 · 101 to go', label: 'A second day of 79 pages', why: 'Every day must be added, not only the first or the last. Start the total before the loop.' },
        { id: 'exact', sel: '.goal #report', op: 'text', run: [['type', '#read', '101'], ['click', '#add']], eq: 'Total: 300 · Goal met', expect: 'Total: 300 · Goal met', label: 'Exactly 300 pages', why: '300 is enough. Use >= and not >.' },
        { id: 'empty', sel: '.goal #report', op: 'text', run: [['click', '#clear']], eq: 'Total: 0 · 300 to go', expect: 'Total: 0 · 300 to go', label: 'Start again with an empty list', why: 'An empty array has length 0, so the loop never runs and the total stays 0. Add up the days you are given, not a fixed number of them.' }
      ],
      visualReview: 'Run the preview and add a week of your own. Check that the report reads well below the goal, exactly on it, and past it.'
    }
  });
})();
