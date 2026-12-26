/* Cards, stacking order, media queries and selector priority: course section 7. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * The preview has no network, so style.css carries a short hand-written copy of the class names used here.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const card = (extra, badge, title, body) => '    <div class="col-12 col-md-4">\n      <article class="card' + extra + '">\n' + badge + '        <div class="cover"></div>\n        <div class="card-body">\n          <h2 class="card-title">' + title + '</h2>\n          <p class="card-text">' + body + '</p>\n        </div>\n      </article>\n    </div>\n';
  const html = '<main class="shelf container">\n  <h1>This month’s books</h1>\n  <div class="row">\n' +
    card(' pick', '        <span class="ribbon">Our pick</span>\n', 'The Night Sky', 'Find ten stars without a telescope.') +
    card('', '', 'Tide Tables', 'A year on a small island.') +
    card('', '', 'Bread First', 'One dough, twelve loaves.') + '  </div>\n</main>';
  const css = c => '/* PRACTICE COPY: a few Bootstrap 5 class names, written by hand.\n   The real file is far bigger. Leave this part as it is. */\n.container {\n  width: 100%;\n  margin: 0 auto;\n  padding: 0 12px;\n}\n.row {\n  display: flex;\n  flex-wrap: wrap;\n  margin: 0 -12px;\n}\n.row > * {\n  flex: none;\n  width: 100%;\n  padding: 0 12px;\n}\n.col-12 { width: 100%; }\n@media (min-width: 768px) {\n  .container { max-width: 720px; }\n  .col-md-4 { width: 33.3333%; }\n}\n.card {\n  position: relative;\n  margin-bottom: 16px;\n  border: 1px solid #c9ced3;\n  border-radius: 6px;\n  background: #ffffff;\n  color: #212529;\n}\n.card-body { padding: 16px; }\n.card-title { margin: 0 0 8px; }\n.card-text { margin: 0; }\n\n/* YOUR OWN STYLES go after Bootstrap. */\n.shelf h1 {\n  font-size: 24px;\n}\n' + c.media + '\n.cover {\n  position: relative;\n  z-index: 1;\n  height: 90px;\n  background: #9db8cf;\n}\n\n.ribbon {\n  position: absolute;\n  top: 10px;\n  right: 10px;\n' + c.ribbon + '  padding: 2px 8px;\n  background: #7a2e12;\n  color: #ffffff;\n}\n\n.shelf .card-title {\n  color: #1f3f5b;\n  font-size: 20px;\n}\n\n' + c.pick + ' {\n  color: #a33b12;\n}';

  window.WebStudioLessons.add('bootstrap-intermediate', {
    chapter: {
      file: 'css', widths: true, name: 'CSS', short: 'Cards and priority', marker: 'class="shelf container"', focus: '.ribbon',
      label: '06 / BOOTSTRAP AND CSS', title: 'Decide which rule wins.',
      sampleTitle: 'Cards, layers and priority',
      objective: 'Build cards, choose which box sits in front, change a style at a screen width, and work out which of two rules wins.',
      sourceNote: 'Follows the topic list of course Section 7 and was checked against MDN and the Bootstrap 4.6 and 5.3 documentation. There is no separate study book for this section, so its transcript has not been reviewed. The bookshelf is an original example, and its practice stylesheet is a short stand-in, not Bootstrap itself. The carousel is described but not run, because it needs Bootstrap’s own JavaScript.',
      sources: [
        { label: 'Bootstrap 5.3 · Cards', url: 'https://getbootstrap.com/docs/5.3/components/card/' },
        { label: 'Bootstrap 4.6 · Carousel (the course version)', url: 'https://getbootstrap.com/docs/4.6/components/carousel/' },
        { label: 'MDN · z-index', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/z-index' },
        { label: 'MDN · Using media queries', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Using' },
        { label: 'MDN · Specificity', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascade/Specificity' }
      ],
      taskTitle: 'Bring the ribbon forward.', taskText: 'In style.css, add z-index: 2 to .ribbon. Run the preview: “Our pick” should appear on the first cover.',
      challengeTitle: 'Finish the bookshelf.', challengeText: 'Bring the ribbon to the front, make the heading 40px from 768px up, and give only the picked book its own title colour.',
      parts: [
        '<p>You add a rule. You save. Nothing changes.</p><p>Usually the browser has read your rule and chosen another one. Or your box is there, behind something else.</p>' +
        codeBlock('.shelf .card-title { color: #1f3f5b; }\n.pick-title { color: #a33b12; }', 'style.css') +
        '<p>If one heading matches both rules, the first one wins, even though the second comes later. There is a simple way to see why.</p>' +
        principle('CSS is never random. When two rules disagree, the browser has a fixed order for choosing.') +
        '<p>You will fix three such puzzles on a small bookshelf made of cards.</p>',

        '<p>Three questions explain most surprises.</p>' +
        model([['z-index', 'Which box<br>is in front?'], ['@media', 'Does this rule apply<br>at this width?'], ['priority', 'Which of two rules<br>wins?']]) +
        '<p>For priority, count what is in each selector. Compare from the left.</p>' +
        codeBlock('                     ids  classes  tags\nh2                    0      0       1\n.card-title           0      1       0\n.shelf .card-title    0      2       0\n#top                  1      0       0', 'count.txt', false) +
        '<p>More ids wins. If that is equal, more classes wins. Then more tags. Only when all three are equal does the <strong>later</strong> rule win.</p><p>One class beats any number of tags, and one id beats any number of classes.</p>',

        '<p>A <strong>card</strong> is Bootstrap’s box for one thing: a book, a person, a price.</p>' +
        codeBlock('<article class="card">\n  <div class="card-body">\n    <h2 class="card-title">Tide Tables</h2>\n    <p class="card-text">A year on a small island.</p>\n  </div>\n</article>', 'index.html') +
        '<p><code>card</code> draws the border. <code>card-body</code> adds the space inside. A card fills its parent, so put it in a column to set its width.</p><p>To change a style at a width, wrap the rule in a <strong>media query</strong>.</p>' +
        codeBlock('.shelf h1 { font-size: 24px; }\n\n@media (min-width: 768px) {\n  .shelf h1 { font-size: 40px; }\n}', 'style.css') +
        '<ol><li>The first rule is for every screen.</li><li><code>min-width: 768px</code> means 768px or wider.</li><li>Inside it is a whole rule, with its own braces.</li></ol>' +
        '<p>To combine selectors, look at the space. <code>.card .title</code> means a title <em>inside</em> a card. <code>.card.pick</code>, with no space, means one element with both classes. <code>h1, h2</code> means either.</p>' +
        '<p>The course also shows the <strong>carousel</strong>, a set of slides. It needs Bootstrap’s JavaScript as well as its CSS, and exactly one slide starts with the class <code>active</code>. It cannot run in this preview.</p>',

        '<p>This lesson’s <code>style.css</code> starts with a short practice copy of Bootstrap’s card and grid classes. Your own styles come after it.</p>' +
        task('Bring the ribbon forward.', 'The first card has a ribbon saying “Our pick”, but the cover hides it. Add <code>z-index: 2;</code> to <code>.ribbon</code> and run the preview.') +
        '<ol><li>The cover has <code>z-index: 1</code>. A higher number goes in front.</li><li>Try <code>z-index: 0</code> on the ribbon. It hides again.</li><li>Remove <code>position: absolute</code>. The ribbon drops back into the page, and <code>z-index</code> no longer does anything.</li></ol><p>Put both lines back when you have seen it.</p>',

        '<p>One heading matches both rules.</p>' +
        codeBlock('<div class="card">\n  <h2 class="title">Bread First</h2>\n</div>', 'index.html', false) + codeBlock('.card .title { color: green; }\n.title { color: red; }', 'style.css', false) +
        '<p><strong>What colour is the heading?</strong></p>',

        '<h3>z-index on a box with no position</h3><p>A normal box ignores <code>z-index</code>. Give it <code>position: relative</code> first. Boxes inside a flex or grid container are an exception: it works on those directly.</p>' +
        '<h3>Reaching for !important</h3><p><code>!important</code> beats the count, so it seems to fix everything. The next change then needs another one. Write a slightly stronger selector instead.</p>' +
        '<h3>The wide rule comes first</h3>' + codeBlock('/* Always 24px: the later rule wins */\n@media (min-width: 768px) {\n  .shelf h1 { font-size: 40px; }\n}\n.shelf h1 { font-size: 24px; }', 'style.css', false) +
        '<p>A media query adds no strength. Put it after the rule it changes.</p>' +
        '<h3>A missing brace</h3><p>A media query closes twice: once for the rule, once for the query.</p>',

        '<p>Fix all three puzzles on the shelf.</p>' +
        task('Finish the bookshelf', 'Bring the ribbon to the front. Make the heading 40px from 768px up, and keep 24px below that. The last rule, <code>.card-title</code>, should colour only the picked book’s title, and win.', 'challenge') +
        hint('Give me a hint', '<p>The picked card has a second class, <code>pick</code>. A title inside it can be found with two classes and a space. That is as strong as <code>.shelf .card-title</code>, and it comes later.</p>') +
        hint('Show one possible answer', codeBlock('@media (min-width: 768px) {\n  .shelf h1 {\n    font-size: 40px;\n  }\n}\n\n.ribbon {\n  z-index: 2;\n}\n\n.pick .card-title {\n  color: #a33b12;\n}', 'style.css', false)) +
        '<p>Check it on Phone and on Laptop. Then tidy up: if two rules say the same thing, keep one.</p>',

        '<ul><li>A card is <code>card</code> with a <code>card-body</code> inside. Its column sets the width.</li><li><code>z-index</code> orders positioned boxes. Higher is in front.</li><li><code>@media (min-width: …)</code> applies a rule from that width up. Put it after the plain rule.</li><li>Priority: count ids, then classes, then tags. On a tie, the later rule wins.</li></ul>' +
        principle('When a style does not show, ask first which rule is winning.') +
        '<p>Your browser’s developer tools show this too: losing rules are crossed out.</p>'
      ],
      prediction: { options: ['Red', 'Black', 'Green'], answer: 2, correct: 'Yes. Two classes beat one, so the order of the rules never matters here.', wrong: 'Count the classes in each selector before you look at which comes last.' },
      quiz: [
        { q: 'Which selector is strongest?', a: ['.card .title', '#top', 'main section h2'], correct: 1, why: 'One id beats any number of classes or tags.' },
        { q: 'z-index: 5 does nothing on a normal box. What is missing?', a: ['A position, such as relative', 'A larger number', 'A width'], correct: 0, why: 'z-index works on positioned boxes. relative is enough, and it does not move the box.' },
        { q: 'When does @media (min-width: 768px) apply?', a: ['Below 768px', 'Only at exactly 768px', 'At 768px and wider'], correct: 2, why: 'min-width is the smallest width where the rule applies.' },
        { q: 'What does .card.pick select?', a: ['A .pick inside a .card', 'One element with both classes', 'Every .card and every .pick'], correct: 1, why: 'With no space, both classes must be on the same element.' },
        { q: 'Two rules have the same count. Which wins?', a: ['The later one', 'The earlier one', 'The longer one'], correct: 0, why: 'Order only decides when the ids, classes and tags are all equal.' }
      ]
    },

    drills: {
      match: { ask: 'What does each selector find?', choices: ['One element with both classes', 'A title inside a card', 'Every card and every title'],
        rows: [{ term: '.card.title', answer: 0 }, { term: '.card .title', answer: 1 }, { term: '.card, .title', answer: 2 }],
        why: 'No space: the same element. A space: inside. A comma: either one.' },
      drills: [
        { name: 'in-front', title: 'Which box is in front',
          concept: '<code>z-index</code> orders <b>positioned</b> boxes. The higher number is in front.',
          d1: { kind: 'Fill the blank', ask: 'Put the label in front of a photo that has z-index: 1.', code: '.label {\n  {{1}}: absolute;\n  {{2}}: {{3}};\n}',
            blanks: [{ a: 'position', lures: ['display'] }, { a: 'z-index', lures: ['front'] }, { a: '2', lures: ['0'] }],
            why: 'It needs a position for <code>z-index</code> to count, and 2 is higher than 1.' },
          d2: { kind: 'Spot the bug', ask: 'The note stays behind the picture. Why?', code: '.picture { position: relative; z-index: 1; }\n.note { z-index: 10; }',
            options: ['.note has no position.', '10 is too high.', 'The picture is too large.'], answer: 0,
            why: 'Add <code>position: relative;</code> to <code>.note</code>. Then its 10 counts.' } },
        { name: 'from-this-width', title: 'From this width up',
          concept: 'A media query holds whole rules that apply only at <b>some widths</b>.',
          d1: { kind: 'Fill the blank', ask: 'Make the menu larger from 992px.', code: '{{1}} ({{2}}: 992px) {\n  .menu { font-size: 20px; }\n}',
            blanks: [{ a: '@media', lures: ['@screen'] }, { a: 'min-width', lures: ['max-width'] }],
            why: '<code>min-width</code> means this wide or wider. <code>max-width</code> would mean the opposite.' },
          d2: { kind: 'Spot the bug', ask: 'The text stays 16px on a laptop. Why?', code: '@media (min-width: 768px) {\n  p { font-size: 20px; }\n}\np { font-size: 16px; }',
            options: ['p cannot be used in a media query.', 'The plain rule comes later and wins the tie.', '768px is too small.'], answer: 1,
            why: 'A media query adds no strength. Move it below the plain rule.' } },
        { name: 'count-the-classes', title: 'Count before you argue',
          concept: 'Compare <b>ids</b>, then <b>classes</b>, then <b>tags</b>. Order only breaks a tie.',
          d1: { kind: 'Fill the blank', ask: 'Colour the price, but only inside a card marked sale. It must beat .shop .price.', code: '{{1}} {{2}} {\n  color: crimson;\n}',
            blanks: [{ a: '.sale', lures: ['sale'] }, { a: '.price', lures: ['price'] }],
            why: 'Two classes tie with <code>.shop .price</code>, so placing it later makes it win.' },
          d2: { kind: 'Spot the bug', ask: 'The heading stays blue. Why?', code: '#top h1 { color: blue; }\n.page .title { color: green; }',
            options: ['Green is not a colour name.', 'The second rule needs a comma.', 'An id beats two classes.'], answer: 2,
            why: 'Compare from the left: one id against none. The browser stops counting there.' } }
      ]
    },

    exercise: {
      id: 'css-bookshelf', title: 'Finish the bookshelf',
      goal: 'In style.css, bring the ribbon in front of the cover. Make the heading 24px on a phone and 40px from 768px. Give only the picked book’s title the colour #a33b12.',
      hints: [
        'The cover has z-index: 1. The ribbon already has a position, so it only needs a higher number.',
        'After the .shelf h1 rule, add @media (min-width: 768px) { … } with a second .shelf h1 rule inside it. Close both braces.',
        'Change the last selector from .card-title to .pick .card-title. It now has two classes, like the rule above it, and it comes later.'
      ],
      starter: { html: html, css: css({ media: '', ribbon: '', pick: '.card-title' }), js: '' },
      solution: { html: html, css: css({ media: '\n@media (min-width: 768px) {\n  .shelf h1 {\n    font-size: 40px;\n  }\n}\n', ribbon: '  z-index: 2;\n', pick: '.pick .card-title' }), js: '' },
      checks: [
        { id: 'ribbon', sel: '.pick .ribbon', op: 'front', expect: 'In front', label: 'The ribbon is in front of the cover', why: 'Both boxes are positioned, so the higher z-index is in front. The cover has 1.' },
        { id: 'phone', sel: '.shelf h1', op: 'css', prop: 'font-size', eq: '24px', run: [['width', 360]], expect: '24px at 360px', label: 'A 24px heading on a phone', why: 'The plain rule is for every screen. Keep it, and change the size only inside the media query.' },
        { id: 'laptop', sel: '.shelf h1', op: 'css', prop: 'font-size', eq: '40px', run: [['width', 900]], expect: '40px at 900px', label: 'A 40px heading on a laptop', why: 'Use @media (min-width: 768px) with a .shelf h1 rule inside, placed after the plain rule.' },
        { id: 'pick', sel: '.pick .card-title', op: 'css', prop: 'color', eq: 'rgb(163, 59, 18)', expect: 'rgb(163, 59, 18)', label: 'The picked title has its own colour', why: '.shelf .card-title has two classes, so one class cannot beat it. Yours needs at least two. #a33b12 is rgb(163, 59, 18).' },
        { id: 'others', sel: '.card:not(.pick) .card-title', op: 'css', prop: 'color', eq: 'rgb(31, 63, 91)', expect: 'rgb(31, 63, 91)', label: 'The other titles keep theirs', why: 'Only the card with the class pick should change. Start the selector from .pick.' }
      ],
      visualReview: 'Run the preview at both widths. Check that the ribbon is easy to read on the cover and that the picked book stands out without shouting.'
    }
  });
})();
