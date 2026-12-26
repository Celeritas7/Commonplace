/* Colour, type, attention and ease of use: course section 8. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="walk">\n  <h1>Night Walk</h1>\n  <p class="when">Friday, 8 pm, at the old bridge</p>\n  <p class="about">A slow two-hour walk by the river. We stop four times to listen, and a guide names what we hear: owls, bats, water, and the last train. Bring a warm coat and quiet shoes.</p>\n  <a class="book" href="#book">Book a place</a>\n  <a class="more" href="#more">See the route</a>\n</main>';
  const css = c => '.walk {\n  padding: 24px;\n  background: #fbf8f1;\n  color: #2b2a27;\n  font-family: Georgia, serif;\n}\n\n.walk h1 {\n  margin: 0 0 8px;\n  font-size: ' + c.h1 + ';\n}\n\n.when {\n  margin: 0 0 24px;\n}\n\n.about {\n  margin: 0 0 24px;\n  color: ' + c.about + ';\n  font-size: 18px;\n  line-height: ' + c.line + ';\n' + c.width + '}\n\n.book, .more {\n  display: inline-block;\n  padding: 10px 16px;\n  border: 2px solid #1f5c4a;\n  color: #1f5c4a;\n  text-decoration: none;\n}\n\n.book {\n' + c.book + '}';

  window.WebStudioLessons.add('web-design', {
    chapter: {
      file: 'css', widths: true, name: 'CSS', short: 'Web design', marker: 'class="walk"', focus: '.about',
      label: '07 / WEB DESIGN', title: 'Make the important thing easy to see.',
      sampleTitle: 'Web design: colour, type and attention',
      objective: 'Choose colours people can read, set text that is comfortable, and lead the eye to one main action.',
      sourceNote: 'Follows the topic list of course Section 8. The numbers for contrast and line spacing were checked against MDN and WCAG. There is no separate study book for this section, so its transcript has not been reviewed. Design advice is partly judgement: the checks cover what can be measured, and the rest is for your own eye. The Night Walk page is an original example.',
      sources: [
        { label: 'MDN · Color contrast', url: 'https://developer.mozilla.org/en-US/docs/Web/Accessibility/Guides/Understanding_WCAG/Perceivable/Color_contrast' },
        { label: 'MDN · line-height', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/line-height' },
        { label: 'MDN · font-family', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/font-family' },
        { label: 'MDN · max-width', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/max-width' }
      ],
      taskTitle: 'Darken the text.', taskText: 'In style.css, change the color of .about to #4a4740. Run the preview and compare how easy it is to read.',
      challengeTitle: 'One page, one clear action.', challengeText: 'Fix the text, give the heading more weight, and make Book a place stand out from the other link.',
      parts: [
        '<p>Two pages can hold the same words. On one, you find the button in a second. On the other, you give up.</p><p>The difference is design. It is less about taste than you might think.</p>' +
        codeBlock('.about {\n  color: #b9b2a3;      /* hard to read */\n  line-height: 1.15;   /* lines too close */\n}', 'style.css') +
        principle('Good design answers one question: what should the reader notice first?') +
        '<p>In this chapter you repair a page for an evening walk. All its content is fine. Only the CSS is wrong.</p>',

        '<p>Four things do most of the work.</p>' +
        model([['colour', 'Sets the mood<br>and must be readable'], ['type', 'The shape and size<br>of the words'], ['layout', 'Space, order<br>and alignment'], ['ease', 'Can people do<br>what they came for?']]) +
        '<p><strong>Contrast</strong> is how far apart two colours are in lightness. It is written as a ratio, from 1 to 1 (the same colour) up to 21 to 1 (black on white). Ordinary text needs at least <strong>4.5 to 1</strong>.</p>' +
        '<p><strong>Hierarchy</strong> is the order in which things are noticed. You make it with size, weight, colour and space. If everything is large, nothing is.</p>' +
        '<p>For colours, start with few: one for the background, one for text, and one <strong>accent</strong> kept for the things people can press.</p>',

        '<p>Work on a page in this order.</p>' +
        codeBlock('.about {\n  color: #4a4740;\n  font-size: 18px;\n  line-height: 1.5;\n  max-width: 560px;\n}', 'style.css') +
        '<ol><li><strong>Readable colour.</strong> Dark grey on cream is above 4.5 to 1.</li><li><strong>Room between lines.</strong> <code>line-height: 1.5</code> means one and a half times the text size. It has no unit, so it still fits if the size changes.</li><li><strong>Shorter lines.</strong> On a wide screen, long lines make it hard to find the next one. <code>max-width</code> stops them. On a phone it changes nothing.</li></ol>' +
        '<p>Then choose fonts. Two families are plenty.</p>' +
        codeBlock('h1 { font-family: Georgia, serif; }\nbody { font-family: Arial, sans-serif; }', 'style.css', false) +
        '<p>A <strong>serif</strong> font has small feet on its letters. A <strong>sans-serif</strong> font does not. The last word in the list is a general family, used when the named font is missing.</p>' +
        '<p>Last, the action. Give the main button a filled background and leave the second one as an outline. The eye goes to the filled one first.</p>',

        '<p>This lesson has its own page. You only change <code>style.css</code>.</p>' +
        task('Darken the text.', 'In the <code>.about</code> rule, change <code>color: #b9b2a3;</code> to <code>color: #4a4740;</code>. Run the preview before and after.') +
        '<ol><li>Look at the result from an arm’s length. Can you still read it?</li><li>Half close your eyes. What stands out? That is what a visitor sees first.</li><li>Switch to <strong>Laptop</strong> and notice how long the lines are.</li></ol>',

        '<p>A page has a cream background, almost white. Which text colour is the safest choice for a long paragraph?</p>' +
        codeBlock('A   color: #c9a86a;   /* light gold */\nB   color: #3b3a36;   /* dark grey */\nC   color: #8fc7b5;   /* light green */', 'style.css', false) +
        '<p><strong>Which one can everyone read?</strong></p>',

        '<h3>Pale grey text</h3><p>It looks calm on a good screen indoors. On a phone in the sun it disappears. Check the ratio, not your mood.</p>' +
        '<h3>Everything shouts</h3><p>Three bright buttons compete, and none of them wins. Choose one main action for each screen.</p>' +
        '<h3>Colour as the only sign</h3><p>“Fields in red are wrong” does not help someone who cannot tell red from green. Add a word or a symbol too.</p>' +
        '<h3>Uneven space</h3>' + codeBlock('/* Five different gaps */\nmargin-bottom: 7px;  13px;  22px;  9px;  30px;\n\n/* A small set of steps */\nmargin-bottom: 8px;  16px;  24px;', 'style.css', false) +
        '<p>Choose a few sizes and use them everywhere. Things that belong together sit closer.</p>' +
        '<h3>Tricking people</h3><p>Hiding the price or the way out may win a click, but it loses trust. Such tricks have a name: <strong>dark patterns</strong>. Learn to spot them, and do not build them.</p>',

        '<p>Repair the whole page.</p>' +
        task('One page, one clear action', 'Make the paragraph readable: <code>#4a4740</code> or darker, line height 1.5 and at most 560px wide. Set the heading to 40px. Fill the <code>.book</code> link with <code>#1f5c4a</code> and give it white text.', 'challenge') +
        hint('Give me a hint', '<p><code>.book</code> already shares a rule with <code>.more</code>. Put the two new lines in the empty <code>.book</code> rule at the end, so only that link changes.</p>') +
        hint('Show one possible answer', codeBlock('.walk h1 {\n  margin: 0 0 8px;\n  font-size: 40px;\n}\n\n.about {\n  margin: 0 0 24px;\n  color: #4a4740;\n  font-size: 18px;\n  line-height: 1.5;\n  max-width: 560px;\n}\n\n.book {\n  background: #1f5c4a;\n  color: #ffffff;\n}', 'style.css', false)) +
        '<p>When it passes, try your own accent colour. Keep the contrast above 4.5.</p>',

        '<ul><li>Text needs a contrast of at least 4.5 to 1 with its background.</li><li>Give paragraphs a line height of about 1.5, and stop very long lines with <code>max-width</code>.</li><li>Use few colours and few fonts. Keep the accent for things people can press.</li><li>One main action for each screen. Size, weight, colour and space decide what is seen first.</li></ul>' +
        principle('Show the page to someone for five seconds. Then ask what it was about.') +
        '<p>That small test tells you more than an hour of adjusting colours alone.</p>'
      ],
      prediction: { options: ['A, light gold', 'B, dark grey', 'C, light green'], answer: 1, correct: 'Yes. Dark on light has a high contrast. The other two are both light, so they fade into the cream.', wrong: 'Compare how light each colour is with the background. The hue matters less.' },
      quiz: [
        { q: 'What is the lowest contrast ratio for ordinary text?', a: ['1 to 1', '2 to 1', '4.5 to 1'], correct: 2, why: 'WCAG asks for at least 4.5 to 1. Large headings may go down to 3 to 1.' },
        { q: 'A text is 20px with line-height: 1.5. How tall is each line?', a: ['30px', '21.5px', '15px'], correct: 0, why: 'A line height without a unit is multiplied by the text size: 20 × 1.5.' },
        { q: 'A page has two buttons. How do you show which is the main one?', a: ['Make both bright', 'Fill one and outline the other', 'Hide the second'], correct: 1, why: 'The filled button draws the eye first, and the other is still there.' },
        { q: 'Why add max-width to a paragraph?', a: ['It loads faster', 'It makes the text larger', 'Very long lines are hard to follow'], correct: 2, why: 'After a long line, the eye struggles to find the start of the next one.' },
        { q: 'What does sans-serif at the end of a font list do?', a: ['It is used if the named fonts are missing', 'It makes the text bold', 'It removes the first font'], correct: 0, why: 'It names a general family, so the browser always has something suitable.' }
      ]
    },

    drills: {
      match: { ask: 'Which tool solves each problem?', choices: ['Contrast', 'Line height', 'Hierarchy'],
        rows: [{ term: 'The text fades into the page', answer: 0 }, { term: 'The lines are packed together', answer: 1 }, { term: 'Nobody notices the button', answer: 2 }],
        why: 'Contrast makes text readable, line height gives it room, and hierarchy decides what is seen first.' },
      drills: [
        { name: 'readable-text', title: 'Dark enough to read',
          concept: 'Text and background need a contrast of at least <b>4.5 to 1</b>.',
          d1: { kind: 'Fill the blank', ask: 'Set a comfortable paragraph on a white page.', code: 'p {\n  {{1}}: {{2}};\n  background: #ffffff;\n}',
            blanks: [{ a: 'color', lures: ['font'] }, { a: '#333333', lures: ['#dddddd'] }],
            why: '<code>#333333</code> is dark grey, far above 4.5 to 1 on white. <code>#dddddd</code> would almost vanish.' },
          d2: { kind: 'Spot the bug', ask: 'Visitors say they cannot read the note. Why?', code: '.note {\n  background: #fff4c2;\n  color: #f2d98b;\n}',
            options: ['The two colours are almost equally light.', 'Yellow is not allowed on websites.', 'The note needs a border.'], answer: 0,
            why: 'Both are pale yellow. Keep the background and make the text dark.' } },
        { name: 'room-to-read', title: 'Give the lines room',
          concept: 'A line height of about <b>1.5</b> and lines that are <b>not too long</b>.',
          d1: { kind: 'Fill the blank', ask: 'Make a long article comfortable on a wide screen.', code: 'article {\n  {{1}}: 1.5;\n  {{2}}: 600px;\n}',
            blanks: [{ a: 'line-height', lures: ['font-weight'] }, { a: 'max-width', lures: ['min-width'] }],
            why: '<code>max-width</code> is a limit, so a phone can still show it narrower.' },
          d2: { kind: 'Spot the bug', ask: 'On a phone, this text runs off the screen. Why?', code: 'article {\n  width: 600px;\n}',
            options: ['600px is not a real size.', 'width is fixed, even on a narrow screen.', 'article needs a class.'], answer: 1,
            why: 'Use <code>max-width: 600px</code>. The box may then shrink.' } },
        { name: 'one-main-action', title: 'One main action',
          concept: 'Fill the <b>main</b> button. Leave the others quiet.',
          d1: { kind: 'Fill the blank', ask: 'Make the buy button stand out, with readable words.', code: '.buy {\n  {{1}}: #7a2e12;\n  color: {{2}};\n}',
            blanks: [{ a: 'background', lures: ['border'] }, { a: '#ffffff', lures: ['#5c2410'] }],
            why: 'White on dark red has a strong contrast. A second dark colour would hide the words.' },
          d2: { kind: 'Spot the bug', ask: 'Few people press “Sign up”. What is the likely reason?', code: 'Sign up      (red, filled)\nWatch video  (red, filled)\nRead more    (red, filled)\nContact us   (red, filled)',
            options: ['Red never works.', 'There are too few buttons.', 'All four look equally important.'], answer: 2,
            why: 'Keep the filled style for Sign up, and make the others outlines or plain links.' } }
      ]
    },

    exercise: {
      id: 'css-night-walk', title: 'One page, one clear action',
      goal: 'In style.css, make the .about text readable (contrast 4.5 or more), with line height 1.5 and max-width 560px. Set the heading to 40px. Fill .book with #1f5c4a and give it white text.',
      hints: [
        'Start with the .about rule. color: #4a4740 is dark enough. Change line-height to 1.5 and add max-width: 560px.',
        'The heading rule is .walk h1. Change its font-size to 40px.',
        'Write background: #1f5c4a; and color: #ffffff; inside the empty .book rule at the end. The .more link should keep its outline.'
      ],
      starter: { html: html, css: css({ h1: '20px', about: '#b9b2a3', line: '1.15', width: '', book: '' }), js: '' },
      solution: { html: html, css: css({ h1: '40px', about: '#4a4740', line: '1.5', width: '  max-width: 560px;\n', book: '  background: #1f5c4a;\n  color: #ffffff;\n' }), js: '' },
      checks: [
        { id: 'readable', sel: '.walk .about', op: 'contrast', n: 4.5, expect: 'At least 4.5 to 1', label: 'The paragraph is dark enough to read', why: 'Pale text on cream has too little contrast. Try #4a4740, or any darker colour.' },
        { id: 'lines', sel: '.walk .about', op: 'css', prop: 'line-height', eq: '27px', expect: '27px', label: 'There is room between the lines', why: 'line-height: 1.5 on 18px text gives 27px. Keep the text at 18px.' },
        { id: 'length', sel: '.walk .about', op: 'css', prop: 'max-width', eq: '560px', run: [['width', 900]], expect: '560px', label: 'Lines stay short on a laptop', why: 'Use max-width, not width, so the paragraph can still shrink on a phone.' },
        { id: 'heading', sel: '.walk h1', op: 'css', prop: 'font-size', eq: '40px', expect: '40px', label: 'The heading leads the page', why: 'At 20px the heading is almost the same size as the text, so nothing stands out.' },
        { id: 'fill', sel: '.walk .book', op: 'css', prop: 'background-color', eq: 'rgb(31, 92, 74)', expect: 'rgb(31, 92, 74)', label: 'Book a place is filled', why: 'Give .book a background of #1f5c4a, which is rgb(31, 92, 74).' },
        { id: 'words', sel: '.walk .book, .walk .more', op: 'contrast', n: 4.5, expect: 'At least 4.5 to 1', label: 'Both links are easy to read', why: 'Green words on a green button vanish. Use white on the filled link, and leave .more as it was.' }
      ],
      visualReview: 'Run the preview on Phone and on Laptop. Look away, look back, and notice where your eye lands first. It should be the heading, then Book a place.'
    }
  });
})();
