/* studio-sets-data.js: graded practice sets, six original exercises per written section (HTML, CSS, JavaScript):
 * two warm-ups, two standard, two stretch. studio-sets.js shows them; studio-preview.js runs the checks in the
 * browser, on the real page. Every check says what it looks for, so a different correct answer still passes.
 * One check: { id, label, why, op, sel, expect, ... }
 *   op exists                          the element is there
 *   op count   n                       exactly n matching elements
 *   op words                           every match has words in it (and there is at least one)
 *   op text    eq                      the text is exactly eq
 *   op attr    name, eq | nothing      the attribute equals eq, or has something in it
 *   op css     prop, eq                the computed style equals eq
 *   op tracks  n                       a grid with n equal columns
 *   op value   eq                      the current value of a field
 *   run: [...]                         done first, in order: ['click', sel], ['type', sel, text], ['var', name, value]
 * `expect` is shown to the learner next to what the browser reported. Ids never change once published:
 * saved results use them. Check with: node Coding/html_css_js_study/tests/sets-browser.cjs */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WebStudioSetData = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var DOT = 'data:image/gif;base64,R0lGODlhAQABAIAAAC9rXgAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==';
  var LEVELS = { 1: 'Warm-up', 2: 'Standard', 3: 'Stretch' };
  function files(html, css, js) { return { html: html, css: css || '', js: js || '' }; }

  var cardsHTML = '<main class="cards">\n  <article class="card">Monday</article>\n  <article class="card">Tuesday</article>\n  <article class="card">Wednesday</article>\n</main>';
  var planHTML = '<main class="cards">\n  <article class="card">Free</article>\n  <article class="card featured">Plus</article>\n  <article class="card">Team</article>\n</main>';
  var accentHTML = '<main>\n  <h1>Tea notes</h1>\n  <p>Green tea likes cooler water.</p>\n  <button class="save">Save note</button>\n</main>';
  var formHTML = '<label for="item">New item</label>\n<input id="item">\n<button id="add">Add</button>\n<ul id="list"></ul>';

  var list = [
    /* ---------- HTML ---------- */
    { id: 'html-headings', language: 'html', level: 1, title: 'Headings in order',
      goal: 'Give the page an h1 that says Garden diary, an h2 that says This week, and a paragraph of your own under it.',
      hints: ['h1 is the page title, so there is one. h2 starts a section inside the page.', 'Replace the two plain lines: <h1>Garden diary</h1>, then <h2>This week</h2>, then a <p> with a sentence.'],
      starter: files('<main>\n  Garden diary\n  This week\n</main>'),
      solution: files('<main>\n  <h1>Garden diary</h1>\n  <h2>This week</h2>\n  <p>The first tomatoes are ready.</p>\n</main>'),
      checks: [
        { id: 'one-h1', label: 'Exactly one h1', op: 'count', sel: 'h1', n: 1, expect: '1 found', why: 'One h1 names the whole page. Sections use h2 and below.' },
        { id: 'h1', label: 'The h1 says Garden diary', op: 'text', sel: 'h1', eq: 'Garden diary', expect: 'Garden diary', why: 'The words go between the opening and closing h1 tags.' },
        { id: 'h2', label: 'An h2 after it says This week', op: 'text', sel: 'h1 ~ h2', eq: 'This week', expect: 'This week', why: 'An h2 is a heading one level down, not just smaller text. It comes after the h1.' },
        { id: 'p', label: 'A paragraph with words under the h2', op: 'words', sel: 'h2 ~ p', expect: 'Words in the p', why: 'Body text belongs in a p element.' }
      ] },
    { id: 'html-list', language: 'html', level: 1, title: 'A list of three',
      goal: 'Turn the packing notes into an unordered list with exactly three items.',
      hints: ['ul is the list. Each item is an li directly inside it.', 'Write <ul>, then three lines like <li>Passport</li>, then </ul>. The words are up to you.'],
      starter: files('<main>\n  <h1>Packing</h1>\n  <p>Passport, charger, book</p>\n</main>'),
      solution: files('<main>\n  <h1>Packing</h1>\n  <ul>\n    <li>Passport</li>\n    <li>Charger</li>\n    <li>Book</li>\n  </ul>\n</main>'),
      checks: [
        { id: 'ul', label: 'One unordered list', op: 'count', sel: 'ul', n: 1, expect: '1 found', why: 'ul groups items whose order does not matter. Use ol when it does.' },
        { id: 'li', label: 'Three items directly inside it', op: 'count', sel: 'ul > li', n: 3, expect: '3 found', why: 'Only li elements belong directly inside ul.' },
        { id: 'words', label: 'Every item has words', op: 'words', sel: 'ul > li', expect: 'Words in every li', why: 'An empty item still shows a bullet and is still read out.' }
      ] },
    { id: 'html-jump-link', language: 'html', level: 2, title: 'A link that jumps',
      goal: 'Inside nav, add a link to #recipes. Then make the Recipes heading reachable by giving its section the matching id.',
      hints: ['A fragment link starts with #. The part after # is the id of the element to jump to.', 'In nav: <a href="#recipes">Recipes</a>. On the section: <section id="recipes">.'],
      starter: files('<nav>\n  Recipes\n</nav>\n<section>\n  <h2>Recipes</h2>\n  <p>Soup, bread and jam.</p>\n</section>'),
      solution: files('<nav>\n  <a href="#recipes">Recipes</a>\n</nav>\n<section id="recipes">\n  <h2>Recipes</h2>\n  <p>Soup, bread and jam.</p>\n</section>'),
      checks: [
        { id: 'link', label: 'A link in nav to #recipes', op: 'attr', sel: 'nav a', name: 'href', eq: '#recipes', expect: 'href = #recipes', why: 'The address goes in href. Without the # the browser looks for another page.' },
        { id: 'words', label: 'The link has words', op: 'words', sel: 'nav a', expect: 'Words in the link', why: 'The words are what people click and what a screen reader announces.' },
        { id: 'target', label: 'One section with id recipes', op: 'count', sel: 'section#recipes', n: 1, expect: '1 found', why: 'The id has no # in it, and an id is used once per page.' },
        { id: 'heading', label: 'The heading is still inside that section', op: 'words', sel: 'section#recipes h2', expect: 'Words in the h2', why: 'The link should land on the heading and its text.' }
      ] },
    { id: 'html-figure', language: 'html', level: 2, title: 'A picture with a caption',
      goal: 'Put the image inside a figure, describe it with alt text, and add a caption.',
      hints: ['figure wraps the image and its figcaption. alt is an attribute of img.', 'Shape: <figure><img src="…" alt="A green square"><figcaption>Our logo</figcaption></figure>. Keep the src as it is.'],
      starter: files('<main>\n  <h1>Our logo</h1>\n  <img src="' + DOT + '" width="80" height="80">\n</main>'),
      solution: files('<main>\n  <h1>Our logo</h1>\n  <figure>\n    <img src="' + DOT + '" width="80" height="80" alt="A plain green square">\n    <figcaption>The logo we use on every page</figcaption>\n  </figure>\n</main>'),
      checks: [
        { id: 'img', label: 'The image is inside a figure', op: 'count', sel: 'figure img[src]', n: 1, expect: '1 found', why: 'figure ties a picture to its caption.' },
        { id: 'alt', label: 'The image has alt text', op: 'attr', sel: 'figure img', name: 'alt', expect: 'alt has words', why: 'alt is read out when the image cannot be seen, and shown when it does not load.' },
        { id: 'caption', label: 'A caption with words', op: 'words', sel: 'figure figcaption', expect: 'Words in the figcaption', why: 'figcaption is visible to everyone. It adds to the alt text and does not replace it.' }
      ] },
    { id: 'html-form', language: 'html', level: 3, title: 'A form that explains itself',
      goal: 'Build a form with a labelled email field (id="email") that must be filled in, and a submit button.',
      hints: ['The label’s for attribute must equal the input’s id. The input type decides which keyboard an iPad shows.', 'Inside form: <label for="email">Email</label>, <input id="email" type="email" required>, <button type="submit">Join</button>.'],
      starter: files('<form>\n  Email\n  <input>\n</form>'),
      solution: files('<form>\n  <label for="email">Email</label>\n  <input id="email" name="email" type="email" required>\n  <button type="submit">Join</button>\n</form>'),
      checks: [
        { id: 'type', label: 'An email field with id email', op: 'attr', sel: 'form input#email', name: 'type', eq: 'email', expect: 'type = email', why: 'type="email" brings up the right keyboard and checks the shape of the address.' },
        { id: 'required', label: 'It must be filled in', op: 'exists', sel: 'form input#email[required]', expect: 'required is set', why: 'required needs no value. Being there is enough.' },
        { id: 'label', label: 'A label for that field', op: 'words', sel: 'form label[for="email"]', expect: 'Words in the label', why: 'Clicking the label focuses the field only when for and id match.' },
        { id: 'submit', label: 'A submit button with words', op: 'words', sel: 'form button[type="submit"]', expect: 'Words in the button', why: 'Say what happens: Join is clearer than Submit.' }
      ] },
    { id: 'html-table', language: 'html', level: 3, title: 'A small timetable',
      goal: 'Build a table with a caption, a header row of two column headers (scope="col"), and two rows of two cells in tbody.',
      hints: ['caption comes first inside table. Headers are th, data cells are td, and both sit inside tr.', 'thead holds one tr with two <th scope="col">. tbody holds two tr, each with two <td>.'],
      starter: files('<table>\n\n</table>', 'th, td {\n  padding: 6px 12px;\n  border: 1px solid #9fb0c3;\n}'),
      solution: files('<table>\n  <caption>Evening classes</caption>\n  <thead>\n    <tr>\n      <th scope="col">Day</th>\n      <th scope="col">Class</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr>\n      <td>Monday</td>\n      <td>Drawing</td>\n    </tr>\n    <tr>\n      <td>Thursday</td>\n      <td>Guitar</td>\n    </tr>\n  </tbody>\n</table>', 'th, td {\n  padding: 6px 12px;\n  border: 1px solid #9fb0c3;\n}'),
      checks: [
        { id: 'caption', label: 'A caption with words', op: 'words', sel: 'table > caption', expect: 'Words in the caption', why: 'The caption says what the table is about before anyone reads the cells.' },
        { id: 'heads', label: 'Two column headers with scope col', op: 'count', sel: 'thead tr > th[scope="col"]', n: 2, expect: '2 found', why: 'scope tells a screen reader which cells a header belongs to.' },
        { id: 'rows', label: 'Two rows in tbody', op: 'count', sel: 'tbody > tr', n: 2, expect: '2 found', why: 'Write tbody yourself: the header row belongs in thead.' },
        { id: 'cells', label: 'Four data cells in all', op: 'count', sel: 'tbody td', n: 4, expect: '4 found', why: 'Two rows of two. Each row needs as many cells as there are headers.' },
        { id: 'words', label: 'Every cell has words', op: 'words', sel: 'tbody td', expect: 'Words in every td', why: 'Empty cells leave a reader guessing.' }
      ] },

    /* ---------- CSS ---------- */
    { id: 'css-heading', language: 'css', level: 1, title: 'Colour the heading',
      goal: 'Make the h1 #1d4f7a and centre its text.',
      hints: ['color is for text. background is for what is behind it.', 'h1 { color: #1d4f7a; text-align: center; }'],
      starter: files('<main>\n  <h1>Harbour walk</h1>\n  <p>Two hours, mostly flat.</p>\n</main>', 'h1 {\n\n}'),
      solution: files('<main>\n  <h1>Harbour walk</h1>\n  <p>Two hours, mostly flat.</p>\n</main>', 'h1 {\n  color: #1d4f7a;\n  text-align: center;\n}'),
      checks: [
        { id: 'color', label: 'The heading is #1d4f7a', op: 'css', sel: 'h1', prop: 'color', eq: 'rgb(29, 79, 122)', expect: 'rgb(29, 79, 122)', why: 'Browsers report colours as rgb. #1d4f7a is rgb(29, 79, 122).' },
        { id: 'align', label: 'Its text is centred', op: 'css', sel: 'h1', prop: 'text-align', eq: 'center', expect: 'center', why: 'text-align goes on the block that holds the text.' }
      ] },
    { id: 'css-inside-outside', language: 'css', level: 1, title: 'Inside and outside',
      goal: 'Give .note 16px of space inside on every side, and 24px of space above it.',
      hints: ['Space inside the edge is padding. Space outside it is margin.', '.note { padding: 16px; margin-top: 24px; }'],
      starter: files('<p>Before the note.</p>\n<div class="note">Bring water.</div>', '.note {\n  background: #fff3d6;\n  color: #3b2f12;\n}'),
      solution: files('<p>Before the note.</p>\n<div class="note">Bring water.</div>', '.note {\n  background: #fff3d6;\n  color: #3b2f12;\n  padding: 16px;\n  margin-top: 24px;\n}'),
      checks: [
        { id: 'pad-top', label: '16px inside, top', op: 'css', sel: '.note', prop: 'padding-top', eq: '16px', expect: '16px', why: 'padding with one value sets all four sides.' },
        { id: 'pad-left', label: '16px inside, left', op: 'css', sel: '.note', prop: 'padding-left', eq: '16px', expect: '16px', why: 'If only some sides pass, check for padding with two values.' },
        { id: 'pad-right', label: '16px inside, right', op: 'css', sel: '.note', prop: 'padding-right', eq: '16px', expect: '16px', why: 'The background colour should reach past the words on every side.' },
        { id: 'pad-bottom', label: '16px inside, bottom', op: 'css', sel: '.note', prop: 'padding-bottom', eq: '16px', expect: '16px', why: 'padding: 16px covers this side too.' },
        { id: 'margin', label: '24px outside, above', op: 'css', sel: '.note', prop: 'margin-top', eq: '24px', expect: '24px', why: 'margin pushes the box away from what is above it. The background does not fill it.' }
      ] },
    { id: 'css-row', language: 'css', level: 2, title: 'A row of cards',
      goal: 'Lay the three cards out in a row with flexbox, with a 12px gap between them.',
      hints: ['Flexbox is switched on at the parent, not on the cards.', '.cards { display: flex; gap: 12px; }'],
      starter: files(cardsHTML, '.card {\n  padding: 12px;\n  background: #edf5ff;\n  color: #244f7c;\n}'),
      solution: files(cardsHTML, '.cards {\n  display: flex;\n  gap: 12px;\n}\n\n.card {\n  padding: 12px;\n  background: #edf5ff;\n  color: #244f7c;\n}'),
      checks: [
        { id: 'flex', label: 'The parent is a flex container', op: 'css', sel: '.cards', prop: 'display', eq: 'flex', expect: 'flex', why: 'display: flex on .cards arranges its children in a row.' },
        { id: 'direction', label: 'The cards run across', op: 'css', sel: '.cards', prop: 'flex-direction', eq: 'row', expect: 'row', why: 'row is the default, so you do not need to write it.' },
        { id: 'gap', label: '12px between the cards', op: 'css', sel: '.cards', prop: 'column-gap', eq: '12px', expect: '12px', why: 'gap only adds space between items, never at the ends. Margins on the cards would.' }
      ] },
    { id: 'css-featured', language: 'css', level: 2, title: 'Only one stands out',
      goal: 'The Plus card should have the background #fff3d6, and the other two should stay white. Something is overriding it: find out what and fix it.',
      hints: ['.featured and .card are equally specific, so the later rule wins.', 'Move .featured below .card, or make it more specific with .card.featured.'],
      starter: files(planHTML, '.featured {\n  background: #fff3d6;\n}\n\n.card {\n  padding: 12px;\n  background: #ffffff;\n  color: #3b2f12;\n  border: 1px solid #d8c79a;\n}'),
      solution: files(planHTML, '.card {\n  padding: 12px;\n  background: #ffffff;\n  color: #3b2f12;\n  border: 1px solid #d8c79a;\n}\n\n.card.featured {\n  background: #fff3d6;\n}'),
      checks: [
        { id: 'featured', label: 'The Plus card is #fff3d6', op: 'css', sel: '.card.featured', prop: 'background-color', eq: 'rgb(255, 243, 214)', expect: 'rgb(255, 243, 214)', why: 'When two rules are equally specific, the one written later wins.' },
        { id: 'first', label: 'The first card stays white', op: 'css', sel: '.card:first-child', prop: 'background-color', eq: 'rgb(255, 255, 255)', expect: 'rgb(255, 255, 255)', why: 'Changing .card would recolour every card.' },
        { id: 'last', label: 'The last card stays white', op: 'css', sel: '.card:last-child', prop: 'background-color', eq: 'rgb(255, 255, 255)', expect: 'rgb(255, 255, 255)', why: 'Only the element with the featured class should change.' }
      ] },
    { id: 'css-grid', language: 'css', level: 3, title: 'Three equal columns',
      goal: 'Turn .cards into a grid with three equal columns and a 16px gap.',
      hints: ['grid-template-columns lists the width of each column. The fr unit shares out the free space.', '.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }'],
      starter: files(cardsHTML, '.card {\n  min-width: 0;\n  background: #e4f2ea;\n  color: #1f4a37;\n}'),
      solution: files(cardsHTML, '.cards {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 16px;\n}\n\n.card {\n  min-width: 0;\n  background: #e4f2ea;\n  color: #1f4a37;\n}'),
      checks: [
        { id: 'grid', label: 'The parent is a grid', op: 'css', sel: '.cards', prop: 'display', eq: 'grid', expect: 'grid', why: 'Like flexbox, grid is switched on at the parent.' },
        { id: 'tracks', label: 'Three columns of equal width', op: 'tracks', sel: '.cards', n: 3, expect: '3 equal columns', why: 'Three tracks of 1fr share the width equally.' },
        { id: 'gap', label: '16px between the columns', op: 'css', sel: '.cards', prop: 'column-gap', eq: '16px', expect: '16px', why: 'gap works the same way in grid as in flexbox.' }
      ] },
    { id: 'css-variable', language: 'css', level: 3, title: 'One colour, two places',
      goal: 'Store #2f6b5e in a custom property called --accent on :root. Use it for the h1 text and the button background, so changing it once changes both.',
      hints: ['A custom property starts with two dashes. Read it back with var(--accent).', ':root { --accent: #2f6b5e; } then h1 { color: var(--accent); } and .save { background: var(--accent); }'],
      starter: files(accentHTML, 'h1 {\n  color: #2f6b5e;\n}\n\n.save {\n  background: #2f6b5e;\n  color: white;\n  border: 0;\n}'),
      solution: files(accentHTML, ':root {\n  --accent: #2f6b5e;\n}\n\nh1 {\n  color: var(--accent);\n}\n\n.save {\n  background: var(--accent);\n  color: white;\n  border: 0;\n}'),
      checks: [
        { id: 'heading', label: 'The heading is #2f6b5e', op: 'css', sel: 'h1', prop: 'color', eq: 'rgb(47, 107, 94)', expect: 'rgb(47, 107, 94)', why: 'The page should look the same as before.' },
        { id: 'button', label: 'The button is #2f6b5e', op: 'css', sel: '.save', prop: 'background-color', eq: 'rgb(47, 107, 94)', expect: 'rgb(47, 107, 94)', why: 'The page should look the same as before.' },
        { id: 'heading-follows', label: 'Changing --accent changes the heading', run: [['var', '--accent', 'rgb(120, 40, 90)']], op: 'css', sel: 'h1', prop: 'color', eq: 'rgb(120, 40, 90)', expect: 'rgb(120, 40, 90)', why: 'The check changes --accent on :root. A colour written out by hand does not follow.' },
        { id: 'button-follows', label: 'Changing --accent changes the button', op: 'css', sel: '.save', prop: 'background-color', eq: 'rgb(120, 40, 90)', expect: 'rgb(120, 40, 90)', why: 'Use var(--accent) in both rules.' }
      ] },

    /* ---------- JavaScript ---------- */
    { id: 'js-greeting', language: 'js', level: 1, title: 'Write to the page',
      goal: 'When the page loads, put the words Hello, Web Studio! into the empty paragraph with id="greeting".',
      hints: ['Find the element first, then change its textContent.', 'document.querySelector("#greeting").textContent = "Hello, Web Studio!";'],
      starter: files('<p id="greeting"></p>', '', '// Find #greeting, then set its text.\n'),
      solution: files('<p id="greeting"></p>', '', 'const greeting = document.querySelector("#greeting");\ngreeting.textContent = "Hello, Web Studio!";'),
      checks: [
        { id: 'text', label: 'The paragraph says Hello, Web Studio!', op: 'text', sel: '#greeting', eq: 'Hello, Web Studio!', expect: 'Hello, Web Studio!', why: 'The selector needs the #, and the text has to match, including the comma and the exclamation mark.' }
      ] },
    { id: 'js-done', language: 'js', level: 1, title: 'Wait for the click',
      goal: 'The message should say Waiting until the button is clicked, and Done after that.',
      hints: ['addEventListener takes the event name and a function. The function runs later, on the click.', 'button.addEventListener("click", () => { message.textContent = "Done"; });'],
      starter: files('<button id="finish">Finish</button>\n<p id="message">Waiting</p>', '', 'const button = document.querySelector("#finish");\nconst message = document.querySelector("#message");\n\nmessage.textContent = "Done";'),
      solution: files('<button id="finish">Finish</button>\n<p id="message">Waiting</p>', '', 'const button = document.querySelector("#finish");\nconst message = document.querySelector("#message");\n\nbutton.addEventListener("click", () => {\n  message.textContent = "Done";\n});'),
      checks: [
        { id: 'before', label: 'It says Waiting before the click', op: 'text', sel: '#message', eq: 'Waiting', expect: 'Waiting', why: 'Code outside the listener runs straight away.' },
        { id: 'after', label: 'It says Done after the click', run: [['click', '#finish']], op: 'text', sel: '#message', eq: 'Done', expect: 'Done', why: 'Pass a function to addEventListener. Do not call it yourself.' }
      ] },
    { id: 'js-toggle', language: 'js', level: 2, title: 'Show and hide',
      goal: 'The details start hidden. Each click on the button should switch them: show, hide, show again.',
      hints: ['Every element has a hidden property that is true or false. ! turns one into the other.', 'button.addEventListener("click", () => { details.hidden = !details.hidden; });'],
      starter: files('<button id="toggle">Details</button>\n<p id="details" hidden>Doors open at seven.</p>', '', 'const button = document.querySelector("#toggle");\nconst details = document.querySelector("#details");\n\nbutton.addEventListener("click", () => {\n  details.hidden = false;\n});'),
      solution: files('<button id="toggle">Details</button>\n<p id="details" hidden>Doors open at seven.</p>', '', 'const button = document.querySelector("#toggle");\nconst details = document.querySelector("#details");\n\nbutton.addEventListener("click", () => {\n  details.hidden = !details.hidden;\n});'),
      checks: [
        { id: 'start', label: 'Hidden at the start', op: 'css', sel: '#details', prop: 'display', eq: 'none', expect: 'none', why: 'Keep the hidden attribute in the HTML.' },
        { id: 'one', label: 'Shown after one click', run: [['click', '#toggle']], op: 'css', sel: '#details', prop: 'display', eq: 'block', expect: 'block', why: 'The first click should turn hidden off.' },
        { id: 'two', label: 'Hidden again after two', run: [['click', '#toggle']], op: 'css', sel: '#details', prop: 'display', eq: 'none', expect: 'none', why: 'Setting hidden to false every time never hides it again. Flip the current value.' },
        { id: 'three', label: 'Shown again after three', run: [['click', '#toggle']], op: 'css', sel: '#details', prop: 'display', eq: 'block', expect: 'block', why: 'The same rule should keep working.' }
      ] },
    { id: 'js-echo', language: 'js', level: 2, title: 'Follow the typing',
      goal: 'As someone types a name, show Hello, followed by the name. When the field is empty, show Hello, stranger.',
      hints: ['The input event fires on every change. The current text is in input.value.', 'Inside the listener: echo.textContent = "Hello, " + (input.value || "stranger");'],
      starter: files('<label for="name">Name</label>\n<input id="name">\n<p id="echo">Hello, stranger</p>', '', 'const input = document.querySelector("#name");\nconst echo = document.querySelector("#echo");\n\n// Listen for "input" on the field.\n'),
      solution: files('<label for="name">Name</label>\n<input id="name">\n<p id="echo">Hello, stranger</p>', '', 'const input = document.querySelector("#name");\nconst echo = document.querySelector("#echo");\n\ninput.addEventListener("input", () => {\n  echo.textContent = "Hello, " + (input.value || "stranger");\n});'),
      checks: [
        { id: 'start', label: 'Hello, stranger at the start', op: 'text', sel: '#echo', eq: 'Hello, stranger', expect: 'Hello, stranger', why: 'Nothing has been typed yet.' },
        { id: 'ada', label: 'Typing Ada shows Hello, Ada', run: [['type', '#name', 'Ada']], op: 'text', sel: '#echo', eq: 'Hello, Ada', expect: 'Hello, Ada', why: 'Read input.value inside the listener. Outside it, you get the value from when the page loaded.' },
        { id: 'grace', label: 'Changing it to Grace follows', run: [['type', '#name', 'Grace']], op: 'text', sel: '#echo', eq: 'Hello, Grace', expect: 'Hello, Grace', why: 'Replace the whole text each time instead of adding to it.' },
        { id: 'empty', label: 'Clearing it brings stranger back', run: [['type', '#name', '']], op: 'text', sel: '#echo', eq: 'Hello, stranger', expect: 'Hello, stranger', why: 'An empty string counts as false, so || can supply the fallback.' }
      ] },
    { id: 'js-render-list', language: 'js', level: 3, title: 'From array to list',
      goal: 'Show every item of the fruit array as an li inside #list, in the same order.',
      hints: ['Loop over the array. For each item, create an element, set its text and append it.', 'for (const name of fruit) { const li = document.createElement("li"); li.textContent = name; list.append(li); }'],
      starter: files('<ul id="list"></ul>', '', 'const fruit = ["Apple", "Pear", "Plum"];\nconst list = document.querySelector("#list");\n'),
      solution: files('<ul id="list"></ul>', '', 'const fruit = ["Apple", "Pear", "Plum"];\nconst list = document.querySelector("#list");\n\nfor (const name of fruit) {\n  const li = document.createElement("li");\n  li.textContent = name;\n  list.append(li);\n}'),
      checks: [
        { id: 'count', label: 'Three items', op: 'count', sel: '#list > li', n: 3, expect: '3 found', why: 'Create a new li inside the loop. Appending the same one again only moves it.' },
        { id: 'first', label: 'Apple is first', op: 'text', sel: '#list > li:first-child', eq: 'Apple', expect: 'Apple', why: 'append adds to the end, so the order of the array is kept.' },
        { id: 'second', label: 'Pear is second', op: 'text', sel: '#list > li:nth-child(2)', eq: 'Pear', expect: 'Pear', why: 'Each li should hold one item.' },
        { id: 'last', label: 'Plum is last', op: 'text', sel: '#list > li:last-child', eq: 'Plum', expect: 'Plum', why: 'If one is missing, check where the loop stops.' }
      ] },
    { id: 'js-add-item', language: 'js', level: 3, title: 'Add to the list',
      goal: 'Clicking Add should append what was typed as an li and clear the field. Ignore the click when the field is blank or only has spaces.',
      hints: ['Read the value and trim() it first. If nothing is left, return before doing anything else.', 'In the listener: const text = item.value.trim(); if (!text) return; then create the li, append it, and set item.value = "";'],
      starter: files(formHTML, '', 'const item = document.querySelector("#item");\nconst list = document.querySelector("#list");\n\ndocument.querySelector("#add").addEventListener("click", () => {\n  const li = document.createElement("li");\n  li.textContent = item.value;\n  list.append(li);\n});'),
      solution: files(formHTML, '', 'const item = document.querySelector("#item");\nconst list = document.querySelector("#list");\n\ndocument.querySelector("#add").addEventListener("click", () => {\n  const text = item.value.trim();\n  if (!text) return;\n  const li = document.createElement("li");\n  li.textContent = text;\n  list.append(li);\n  item.value = "";\n});'),
      checks: [
        { id: 'add', label: 'Adding Milk puts it in the list', run: [['type', '#item', 'Milk'], ['click', '#add']], op: 'text', sel: '#list > li:last-child', eq: 'Milk', expect: 'Milk', why: 'Create the li inside the listener and append it to #list.' },
        { id: 'clear', label: 'The field is empty afterwards', op: 'value', sel: '#item', eq: '', expect: 'Empty', why: 'Set item.value to an empty string so the next item can be typed straight away.' },
        { id: 'blank', label: 'Spaces only are ignored', run: [['type', '#item', '   '], ['click', '#add']], op: 'count', sel: '#list > li', n: 1, expect: '1 found', why: 'trim() removes spaces at both ends. Check the result before creating anything.' },
        { id: 'second', label: 'A second item is added after it', run: [['type', '#item', 'Bread'], ['click', '#add']], op: 'text', sel: '#list > li:nth-child(2)', eq: 'Bread', expect: 'Bread', why: 'Earlier items should stay.' }
      ] }
  ];
  return {
    list: list, levels: LEVELS,
    get: function (id) { return list.find(function (ex) { return ex.id === id; }); },
    byLanguage: function (language) { return list.filter(function (ex) { return ex.language === language; }); }
  };
});
