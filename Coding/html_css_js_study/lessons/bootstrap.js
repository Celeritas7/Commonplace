/* Bootstrap's grid, containers and buttons: course section 6. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * The preview has no network, so style.css carries a short hand-written copy of the class names used here.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = c => '<header class="club">\n  <h1>The Page Club</h1>\n  <p>One book a month, read together.</p>\n  <a id="join"' + c.join + ' href="#meet">Join the club</a>\n</header>\n<main' + c.main + '>\n  <div' + c.row + '>\n    <section' + c.col + '>\n      <h2>Pick</h2>\n      <p>Vote for the next book.</p>\n    </section>\n    <section' + c.col + '>\n      <h2>Read</h2>\n      <p>Four weeks, your own pace.</p>\n    </section>\n    <section' + c.col + ' id="meet">\n      <h2>Meet</h2>\n      <p>First Tuesday, seven o’clock.</p>\n    </section>\n  </div>\n</main>';
  const css = '/* PRACTICE COPY: a few Bootstrap 5 class names, written by hand.\n   The real file is far bigger. Leave this part as it is. */\n.container {\n  width: 100%;\n  margin: 0 auto;\n  padding: 0 12px;\n}\n.row {\n  display: flex;\n  flex-wrap: wrap;\n  margin: 0 -12px;\n}\n.row > * {\n  flex: none;\n  width: 100%;\n  padding: 0 12px;\n}\n.col-6 { width: 50%; }\n.col-12 { width: 100%; }\n@media (min-width: 768px) {\n  .container { max-width: 720px; }\n  .col-md-4 { width: 33.3333%; }\n  .col-md-6 { width: 50%; }\n}\n.btn {\n  display: inline-block;\n  padding: 6px 12px;\n  border: 1px solid transparent;\n  border-radius: 6px;\n  text-decoration: none;\n}\n.btn-primary {\n  background: #0d6efd;\n  color: #ffffff;\n}\n.btn-outline-dark {\n  border-color: #212529;\n  color: #212529;\n}\n\n/* YOUR OWN STYLES go after Bootstrap. */\n.club {\n  margin-bottom: 20px;\n  padding: 24px;\n  background: #fdf3df;\n  color: #212529;\n}';

  window.WebStudioLessons.add('bootstrap', {
    chapter: {
      file: 'css', edit: 'html', widths: true, name: 'CSS', short: 'Bootstrap grid', marker: 'class="club"', focus: 'id="join"',
      label: '05 / BOOTSTRAP', title: 'Borrow a layout that already works.',
      sampleTitle: 'Bootstrap: grid and buttons',
      objective: 'Add Bootstrap to a page, lay out columns that stack on a phone, and style a link as a button with classes alone.',
      sourceNote: 'Follows the topic list of course Section 6 and was checked against the Bootstrap 4.6 and 5.3 documentation. The course videos use Bootstrap 4; the differences are pointed out. There is no separate study book for this section, so its transcript has not been reviewed. The book club page is an original example, and its practice stylesheet is a short stand-in, not Bootstrap itself.',
      sources: [
        { label: 'Bootstrap 5.3 · Get started', url: 'https://getbootstrap.com/docs/5.3/getting-started/introduction/' },
        { label: 'Bootstrap 5.3 · Containers', url: 'https://getbootstrap.com/docs/5.3/layout/containers/' },
        { label: 'Bootstrap 5.3 · Grid', url: 'https://getbootstrap.com/docs/5.3/layout/grid/' },
        { label: 'Bootstrap 4.6 · Grid (the course version)', url: 'https://getbootstrap.com/docs/4.6/layout/grid/' },
        { label: 'Bootstrap 5.3 · Moving from version 4', url: 'https://getbootstrap.com/docs/5.3/migration/' }
      ],
      taskTitle: 'Make the link a button.', taskText: 'In index.html, add class="btn btn-primary" to the link with id="join". Run the preview.',
      challengeTitle: 'Three columns, one phone.', challengeText: 'Use container, row and column classes so the three sections stack on a phone and share one line on a laptop.',
      parts: [
        '<p>You can now place boxes yourself. Doing it for every page, on every screen size, is a lot of repeated work.</p><p><strong>Bootstrap</strong> is a stylesheet other people have already written and tested. You add it to your page, then use its class names.</p>' +
        codeBlock('<a class="btn btn-primary" href="#meet">Join the club</a>', 'index.html') +
        '<p>Two class names, and the link looks like a button. You wrote no CSS.</p>' +
        principle('A framework is CSS you did not have to write. You still have to know what it does.') +
        '<p>In this chapter you lay out the page of a small book club.</p>',

        '<p>Bootstrap’s layout is three boxes, one inside the other.</p>' +
        model([['container', 'Holds the page<br>and centres it'], ['row', 'One line<br>of columns'], ['col-…', 'A column<br>inside a row']]) +
        '<p>Every row is <strong>12 parts</strong> wide. A column says how many parts it takes: <code>col-6</code> is half, <code>col-4</code> is a third.</p>' +
        '<p>Add a screen size and the class waits for it. <code>col-md-4</code> means “a third, from 768px and wider”. On anything narrower, the column takes the whole line.</p>' +
        '<ul><li><code>sm</code> starts at 576px</li><li><code>md</code> starts at 768px</li><li><code>lg</code> starts at 992px</li><li><code>xl</code> starts at 1200px</li></ul><p>So you write for the phone first, then say what changes when there is more room.</p>',

        '<p>First, connect Bootstrap. Its “Get started” page gives you a line for the head of your page.</p>' +
        codeBlock('<head>\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <link rel="stylesheet" href="…/bootstrap.min.css">\n  <link rel="stylesheet" href="style.css">\n</head>', 'index.html', false) +
        '<p>The order matters. When two rules are equally strong, the later one wins, so your own <code>style.css</code> comes last.</p><p>Then build the grid.</p>' +
        codeBlock('<main class="container">\n  <div class="row">\n    <section class="col-12 col-md-4">Pick</section>\n    <section class="col-12 col-md-4">Read</section>\n    <section class="col-12 col-md-4">Meet</section>\n  </div>\n</main>', 'index.html') +
        '<ol><li><code>col-12</code>: on a phone, each section fills the line.</li><li><code>col-md-4</code>: from 768px, each takes 4 of 12 parts.</li><li>4 + 4 + 4 = 12, so all three fit on one line.</li></ol>' +
        '<p>Buttons work in pairs too. <code>btn</code> gives the shape and <code>btn-primary</code> the colour. Add <code>btn-lg</code> for a larger one.</p>',

        '<p>The preview here has no internet, so it cannot load the real Bootstrap. This lesson’s <code>style.css</code> starts with a <strong>short practice copy</strong>: the same class names and sizes, but only the few you need. You work in <code>index.html</code>.</p>' +
        task('Make the link a button.', 'Find the link with <code>id="join"</code>. Give it <code>class="btn btn-primary"</code> and run the preview.') +
        '<ol><li>Try <code>btn</code> alone. It has the shape but no colour.</li><li>Try <code>btn btn-outline-dark</code>.</li><li>Go back to <code>btn btn-primary</code>.</li></ol>' +
        '<p>Above the result you can switch between <strong>Phone</strong> and <strong>Laptop</strong>. It shows the page at that width, made smaller to fit.</p>',

        '<p>Four photos sit in one row, on a laptop.</p>' +
        codeBlock('<div class="row">\n  <div class="col-md-6">1</div>\n  <div class="col-md-6">2</div>\n  <div class="col-md-6">3</div>\n  <div class="col-md-6">4</div>\n</div>', 'index.html', false) +
        '<p><strong>How are they arranged?</strong></p>',

        '<h3>A column outside a row</h3><p><code>col-md-4</code> only works directly inside a <code>row</code>. Put your content in columns, and the columns in the row.</p>' +
        '<h3>Only half of a pair</h3><p><code>class="btn-primary"</code> without <code>btn</code> gives a colour with no button shape.</p>' +
        '<h3>Your styles do nothing</h3><p>Check the order of the two <code>link</code> lines. If Bootstrap comes last, its rules win a tie.</p>' +
        '<h3>Mixing versions</h3><p>The course videos use Bootstrap 4. Today’s version is 5, and some names changed.</p>' +
        codeBlock('Bootstrap 4      Bootstrap 5\nml-3, mr-3       ms-3, me-3\ndata-toggle      data-bs-toggle\nno-gutters       g-0', 'names.txt', false) +
        '<p>The grid and button classes in this chapter are the same in both. When a copied example does not work, check its version first.</p>',

        '<p>Now lay out the whole page.</p>' +
        task('Three columns, one phone', 'Make <code>main</code> the container and the <code>div</code> the row. Give each section classes so it fills the line on a phone and takes a third on a laptop. Keep the button.', 'challenge') +
        hint('Give me a hint', '<p>Every section gets the same two classes. One is for the phone, <code>col-12</code>. The other starts at <code>md</code>.</p>') +
        hint('Show one possible answer', codeBlock('<main class="container">\n  <div class="row">\n    <section class="col-12 col-md-4">\n      <h2>Pick</h2>\n      <p>Vote for the next book.</p>\n    </section>\n    …\n  </div>\n</main>', 'index.html', false)) +
        '<p>Run it, then switch between Phone and Laptop.</p>',

        '<ul><li>Bootstrap is a ready-made stylesheet. Link it before your own.</li><li>The order is always container, row, column.</li><li>A row has 12 parts. <code>col-md-4</code> takes 4 of them from 768px up.</li><li>Component classes come in pairs: <code>btn</code> and <code>btn-primary</code>.</li></ul>' +
        principle('Start with the phone. Then add what changes when there is more room.') +
        '<p>Next come cards, and what to do when Bootstrap’s rules and yours disagree.</p>'
      ],
      prediction: { options: ['Four on one line', 'Two lines of two', 'Four lines of one'], answer: 1, correct: 'Yes. Each takes 6 of 12 parts, so two fill a line and the rest move to the next.', wrong: 'Add up the parts: 6 + 6 is already 12. What happens to the third one?' },
      quiz: [
        { q: 'Which classes make three equal columns on a laptop?', a: ['col-md-3', 'col-md-4', 'col-md-12'], correct: 1, why: 'A row has 12 parts, and 12 divided by 3 is 4.' },
        { q: 'What does col-md-6 do on a 400px phone?', a: ['It fills the line', 'It takes half the line', 'It hides the column'], correct: 0, why: 'md starts at 768px. Below that the column takes the full width.' },
        { q: 'Which link should come last in the head?', a: ['Bootstrap', 'It makes no difference', 'Your own style.css'], correct: 2, why: 'When two rules are equally strong the later one wins, so yours goes last.' },
        { q: 'What goes directly inside a row?', a: ['Columns', 'A container', 'Any text you like'], correct: 0, why: 'A row is a line of columns. The content goes inside the columns.' },
        { q: 'A link has class="btn-primary" and looks wrong. What is missing?', a: ['btn-lg', 'btn', 'container'], correct: 1, why: 'btn gives the shape and spacing. btn-primary only adds the colours.' }
      ]
    },

    drills: {
      match: { ask: 'What does each class do?', choices: ['Centres the page content', 'Holds a line of columns', 'Sets a column’s width'],
        rows: [{ term: 'container', answer: 0 }, { term: 'row', answer: 1 }, { term: 'col-md-4', answer: 2 }, { term: 'col-6', answer: 2 }],
        why: 'Container, then row, then columns. Each one goes inside the one before.' },
      drills: [
        { name: 'twelve-parts', title: 'Twelve parts to a row',
          concept: 'The numbers in one line of columns add up to <b>12</b>.',
          d1: { kind: 'Fill the blank', ask: 'A wide text column and a narrow side column, together filling the row.', code: '<div class="{{1}}">\n  <article class="{{2}}">…</article>\n  <aside class="col-md-4">…</aside>\n</div>',
            blanks: [{ a: 'row', lures: ['container'] }, { a: 'col-md-8', lures: ['col-md-6'] }],
            why: '8 + 4 = 12. The two columns sit directly inside a <code>row</code>.' },
          d2: { kind: 'Spot the bug', ask: 'The third box drops to a new line. Why?', code: '<div class="row">\n  <div class="col-md-5">A</div>\n  <div class="col-md-5">B</div>\n  <div class="col-md-5">C</div>\n</div>',
            options: ['A row can only hold two boxes.', '5 + 5 + 5 is more than 12.', 'They need class="container".'], answer: 1,
            why: 'Two of them use 10 parts, so 5 more do not fit. Use <code>col-md-4</code> for three.' } },
        { name: 'phone-first', title: 'Phone first, then wider',
          concept: 'A size in the class name means “from this width <b>and up</b>”.',
          d1: { kind: 'Fill the blank', ask: 'Two side by side on every phone, four side by side from 768px.', code: '<div class="{{1}} {{2}}">Photo</div>',
            blanks: [{ a: 'col-6', lures: ['col-2'] }, { a: 'col-md-3', lures: ['col-md-4'] }],
            why: 'Half a row gives two on a line. A quarter of a row, 3 of 12, gives four.' },
          d2: { kind: 'Spot the bug', ask: 'These columns are squeezed on a phone. Why?', code: '<div class="col-4">Text</div>\n<div class="col-4">Text</div>\n<div class="col-4">Text</div>',
            options: ['col-4 has no size, so it applies on phones too.', 'They need more text.', 'Phones cannot show columns.'], answer: 0,
            why: 'Use <code>col-12 col-md-4</code>, so they stack until there is room.' } },
        { name: 'link-order', title: 'Your styles come last',
          concept: 'When two rules are equally strong, the <b>later</b> one wins.',
          d1: { kind: 'Fill the blank', ask: 'Load Bootstrap, then your own changes.', code: '<link rel="stylesheet" href="{{1}}">\n<link rel="{{2}}" href="{{3}}">',
            blanks: [{ a: 'bootstrap.min.css', lures: ['bootstrap.html'] }, { a: 'stylesheet', lures: ['script'] }, { a: 'style.css', lures: [] }],
            why: 'Your file is read second, so it can change what Bootstrap set.' },
          d2: { kind: 'Spot the bug', ask: 'Your .btn colour never shows. Why?', code: '<link rel="stylesheet" href="style.css">\n<link rel="stylesheet" href="bootstrap.min.css">',
            options: ['CSS files must be in a folder.', 'A page can use only one stylesheet.', 'Bootstrap is loaded after your file.'], answer: 2,
            why: 'Swap the two lines, so your rule comes later.' } }
      ]
    },

    exercise: {
      id: 'bootstrap-club-page', title: 'Three columns, one phone',
      goal: 'In index.html, style the join link with btn and btn-primary. Make main the container and its div the row. The three sections must stack on a phone and share one line on a laptop.',
      hints: [
        'The link needs two class names in one attribute, with a space between them: class="btn btn-primary".',
        'main gets class="container" and the div inside it gets class="row". The sections stay directly inside the row.',
        'Give every section class="col-12 col-md-4". The third one already has an id; a tag can have both an id and a class.'
      ],
      starter: { html: html({ join: '', main: '', row: '', col: '' }), css: css, js: '' },
      solution: { html: html({ join: ' class="btn btn-primary"', main: ' class="container"', row: ' class="row"', col: ' class="col-12 col-md-4"' }), css: css, js: '' },
      checks: [
        { id: 'button', sel: 'a#join.btn.btn-primary', op: 'words', expect: 'btn and btn-primary', label: 'The join link is a Bootstrap button', why: 'Put both names in one class attribute on the link: btn for the shape and btn-primary for the colour. Keep its words.' },
        { id: 'container', sel: 'main.container > .row', op: 'exists', expect: 'main.container > .row', label: 'A row inside the container', why: 'main holds and centres the page, and the row sits directly inside it.' },
        { id: 'phone', sel: 'main > .row > section', op: 'across', n: 1, run: [['width', 360]], expect: 'One per line at 360px', label: 'On a phone, the sections stack', why: 'Without a size, a column class works on phones too. col-12 keeps each section on its own line.' },
        { id: 'laptop', sel: 'main > .row > section', op: 'across', n: 3, run: [['width', 900]], expect: '3 side by side at 900px', label: 'On a laptop, all three share a line', why: 'Each section needs 4 of the 12 parts from 768px up: col-md-4.' }
      ],
      visualReview: 'Run the preview and switch between Phone and Laptop. Check that the text lines up under the header and that the button is easy to read.'
    }
  });
})();
