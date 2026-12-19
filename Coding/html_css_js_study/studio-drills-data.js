/* studio-drills-data.js: in-lesson practice for the three Web Studio lessons, written for Commonplace.
 *   match   shown under part 2 (The mental model): pick what each piece is. Practice only, not saved.
 *   drills  shown under part 8 (Quick recap): per idea, a tap-to-fill blank (d1) then a spot-the-bug (d2).
 *           Results save in the lesson record (lessons.<id>.drills) and sync with the rest of your study.
 * Blanks: {{1}}, {{2}} … in `code`, one entry per blank in `blanks`: { a: answer, lures: [wrong chips] }.
 * Variant `name`s are stable IDs for saved results: do not rename one that has shipped. */
window.WEB_STUDIO_DRILLS = {
  html: {
    match: { ask: 'What is each piece of this element?', code: '<h1>My study desk</h1>', choices: ['Opening tag', 'Content', 'Closing tag'],
      rows: [{ term: '<h1>', answer: 0 }, { term: 'My study desk', answer: 1 }, { term: '</h1>', answer: 2 }],
      why: 'The opening and closing tags wrap the content. Together the three pieces make one element.' },
    drills: [
      { name: 'element-anatomy', title: 'Tags come in matching pairs',
        concept: 'Most elements open with <code>&lt;name&gt;</code> and close with <code>&lt;/name&gt;</code>, using the <b>same name</b>.',
        d1: { kind: 'Fill the blank', ask: 'Make My study desk the main heading.', code: '<{{1}}>My study desk</{{2}}>',
          blanks: [{ a: 'h1', lures: ['p', 'main'] }, { a: 'h1', lures: [] }],
          why: 'The opening and closing tag name the same element: <code>h1</code> both times.' },
        d2: { kind: 'Spot the bug', ask: 'The page looks fine in the browser. What is wrong with this line?', code: '<h1>My study desk</p>',
          options: ['Nothing: the browser shows it correctly.', 'It closes with </p>, so the tags do not match.', 'Headings cannot contain the word desk.'], answer: 1,
          why: 'Browsers repair broken markup, so it can look right and still have the wrong structure. Close an <code>h1</code> with <code>&lt;/h1&gt;</code>.' } },
      { name: 'roles-not-looks', title: 'Choose the element for its role',
        concept: 'HTML says what each piece <b>is</b>: a heading, a paragraph, a button. How it looks is CSS’s job.',
        d1: { kind: 'Fill the blank', ask: 'Give the page a heading and a paragraph.', code: '<{{1}}>My reading list</h1>\n<{{2}}>Three books for this month.</p>',
          blanks: [{ a: 'h1', lures: ['button'] }, { a: 'p', lures: ['h2'] }],
          why: '<code>h1</code> gives the main heading role; <code>p</code> marks a paragraph.' },
        d2: { kind: 'Spot the bug', ask: 'Someone wants the sentence to look bigger. What is wrong with this?', code: '<h1>Three books for this month.</h1>',
          options: ['It turns a sentence into the page’s main heading just to change its size.', 'h1 cannot hold a full stop.', 'Nothing: h1 is the way to make text bigger.'], answer: 0,
          why: 'Size is presentation. Keep the sentence a <code>p</code> and change its size with CSS, so the page’s structure stays true.' } },
      { name: 'main-and-button', title: 'main holds the page’s content',
        concept: '<code>main</code> marks the main content area. A <code>button</code> is a control a person can press.',
        d1: { kind: 'Fill the blank', ask: 'Wrap the card in main and add a Start reading button.', code: '<{{1}} class="card">\n  <h1>My reading list</h1>\n  <{{2}}>Start reading</button>\n</main>',
          blanks: [{ a: 'main', lures: ['card'] }, { a: 'button', lures: ['click'] }],
          why: '<code>class="card"</code> is a name for styling, not an element. The element is <code>main</code>, and the control is <code>button</code>.' },
        d2: { kind: 'Spot the bug', ask: 'Which part of this card is broken?', code: '<main class="card">\n  <h1>My reading list</h1>\n  <button>Start reading</main>\n</button>',
          options: ['The heading should come after the button.', 'The button closes after main, so the elements overlap instead of nesting.', 'class="card" belongs on the h1.'], answer: 1,
          why: 'Close the inner element first: <code>&lt;/button&gt;</code> before <code>&lt;/main&gt;</code>. Elements nest; they never overlap.' } }
    ]
  },
  css: {
    match: { ask: 'What is each part of this rule?', code: '.card { padding: 24px; }', choices: ['Selector', 'Property', 'Value'],
      rows: [{ term: '.card', answer: 0 }, { term: 'padding', answer: 1 }, { term: '24px', answer: 2 }],
      why: 'The selector picks the elements; the property names what to change; the value says how much.' },
    drills: [
      { name: 'rule-anatomy', title: 'A selector, then declarations in braces',
        concept: '<code>.card</code> selects <code>class="card"</code>. Each declaration is <code>property: value;</code>.',
        d1: { kind: 'Fill the blank', ask: 'Give the card 24px of inner space.', code: '.{{1}} {\n  {{2}}: 24px;\n}',
          blanks: [{ a: 'card', lures: ['main', 'class'] }, { a: 'padding', lures: ['margin'] }],
          why: 'The dot plus the class name selects the card; <code>padding</code> adds space inside its edge.' },
        d2: { kind: 'Spot the bug', ask: 'This rule changes nothing on the page. Why?', code: 'card {\n  padding: 24px;\n}',
          options: ['padding needs quotation marks.', 'Without the dot it selects an element named card, which the page does not have.', 'Rules must be written on one line.'], answer: 1,
          why: 'A class selector starts with a dot: <code>.card</code>.' } },
      { name: 'padding-units', title: 'Inside space needs a unit',
        concept: 'Padding is space <b>inside</b> the border. A nonzero length needs a unit such as <code>px</code>; zero does not.',
        d1: { kind: 'Fill the blank', ask: 'Give the card more room inside its edge.', code: '.card {\n  {{1}}: 32{{2}};\n}',
          blanks: [{ a: 'padding', lures: ['margin', 'border'] }, { a: 'px', lures: ['pt'] }],
          why: '<code>padding: 32px</code> adds 32 pixels of space between the content and the card’s edge.' },
        d2: { kind: 'Spot the bug', ask: 'The padding is ignored. What is wrong?', code: '.card {\n  padding: 24;\n}',
          options: ['24 is too small to see.', 'padding cannot be used on a class.', 'A nonzero length needs a unit: 24px.'], answer: 2,
          why: 'The browser ignores an invalid declaration. Write <code>24px</code>; only <code>0</code> may leave the unit off.' } },
      { name: 'surface-and-corners', title: 'Surface, text colour and corners',
        concept: '<code>background</code> paints the surface, <code>color</code> sets the text, <code>border-radius</code> rounds the corners.',
        d1: { kind: 'Fill the blank', ask: 'Give the card a light blue surface and 12px rounded corners.', code: '.card {\n  {{1}}: #edf5ff;\n  {{2}}: 12px;\n}',
          blanks: [{ a: 'background', lures: ['color'] }, { a: 'border-radius', lures: ['border'] }],
          why: '<code>background</code> colours the card’s surface; <code>border-radius</code> rounds its corners.' },
        d2: { kind: 'Spot the bug', ask: 'This should give the card a light blue surface. What happens instead?', code: '.card {\n  color: #edf5ff;\n}',
          options: ['The text turns very pale, because color sets the text colour.', 'The card turns light blue as intended.', 'Nothing: colours need quotation marks.'], answer: 0,
          why: '<code>color</code> is the text colour. Use <code>background</code> for the surface.' } }
    ]
  },
  js: {
    match: { ask: 'Which step does each piece of code do?', code: 'querySelector · addEventListener · count += 1 · textContent', choices: ['Find the button', 'Wait for a click', 'Change the value', 'Show the value'],
      rows: [{ term: 'querySelector("#counter")', answer: 0 }, { term: 'addEventListener("click", …)', answer: 1 }, { term: 'count += 1', answer: 2 }, { term: 'button.textContent = …', answer: 3 }],
      why: 'Select, listen, update, render: each line has one job.' },
    drills: [
      { name: 'select', title: 'Find the element first',
        concept: '<code>querySelector</code> uses CSS selector syntax: <code>#counter</code> finds <code>id="counter"</code>.',
        d1: { kind: 'Fill the blank', ask: 'Keep a reference to the button with id="counter".', code: 'const button = document.{{1}}("{{2}}");',
          blanks: [{ a: 'querySelector', lures: ['getElement'] }, { a: '#counter', lures: ['.counter', 'counter'] }],
          why: '<code>#</code> selects by id, as in CSS. A dot would look for a class.' },
        d2: { kind: 'Spot the bug', ask: 'button is null, so the next line fails. Why?', code: 'const button = document.querySelector("counter");',
          options: ['querySelector only works on forms.', 'Without # it looks for an element named counter, not id="counter".', 'The id must be written in capitals.'], answer: 1,
          why: 'Write <code>"#counter"</code>. A bare name selects elements by their tag name.' } },
      { name: 'listen', title: 'let for a value that changes',
        concept: '<code>addEventListener("click", …)</code> runs the function on every click. A value that changes needs <code>let</code>.',
        d1: { kind: 'Fill the blank', ask: 'Run the function on each click of the button.', code: 'button.{{1}}("{{2}}", () => {\n  count += 1;\n});',
          blanks: [{ a: 'addEventListener', lures: ['onclick'] }, { a: 'click', lures: ['press', 'tap'] }],
          why: 'The listener waits for the <code>click</code> event; registering it does not run it.' },
        d2: { kind: 'Spot the bug', ask: 'The first click throws an error. Why?', code: 'const count = 0;\nbutton.addEventListener("click", () => {\n  count += 1;\n});',
          options: ['count was declared with const, so it cannot be given a new value.', 'The arrow function needs the word function.', 'count must start at 1.'], answer: 0,
          why: 'Use <code>let count = 0;</code>. <code>const</code> suits <code>button</code>, which keeps the same reference.' } },
      { name: 'render', title: 'Change the value, then show it',
        concept: 'Changing <code>count</code> does not change the page. <code>textContent</code> writes the new value into the button.',
        d1: { kind: 'Fill the blank', ask: 'Add one, then show the new count on the button.', code: 'count {{1}} 1;\nbutton.{{2}} = "Clicks: " + count;',
          blanks: [{ a: '+=', lures: ['=', '=='] }, { a: 'textContent', lures: ['value'] }],
          why: '<code>+=</code> adds to the current value; <code>textContent</code> writes it where the reader can see it.' },
        d2: { kind: 'Spot the bug', ask: 'Clicks change count, but the label never changes. What is missing?', code: 'button.addEventListener("click", () => {\n  count += 1;\n});',
          options: ['A second listener for the same click.', 'A line that writes count into button.textContent.', 'Changing let to const.'], answer: 1,
          why: 'State in memory and what the page shows are separate. Update the label after changing the value.' } }
    ]
  }
};
