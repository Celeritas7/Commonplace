/* Boxes, display and position: course section 5. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="reader">\n  <span class="badge">New</span>\n  <h1>Mina reads</h1>\n  <p>Three kinds of book, one chair by the window.</p>\n  <ul class="tags">\n    <li class="tag">Space</li>\n    <li class="tag">Sea</li>\n    <li class="tag">Food</li>\n  </ul>\n</main>';
  const base = extra => '.reader {\n' + extra.reader + '  padding: 20px;\n  border: 2px solid #9db8cf;\n  background: #f3f8fd;\n  color: #1f3f5b;\n}\n\n.tags {\n  margin: 0;\n  padding: 0;\n  list-style: none;\n}\n\n.tag {\n' + extra.tag + '  padding: 4px 10px;\n  background: #d8e8f6;\n}\n\n.badge {\n' + extra.badge + '  padding: 2px 8px;\n  background: #1f3f5b;\n  color: #ffffff;\n}';

  window.WebStudioLessons.add('css-intermediate', {
    chapter: {
      file: 'css', name: 'CSS', short: 'Boxes and position', marker: 'class="reader"', focus: '.reader',
      label: '04 / CSS LAYOUT', title: 'Put each box where it belongs.',
      sampleTitle: 'Boxes, display and position',
      objective: 'Work out how wide a box really is, choose how it shares a line, and pin one box to the corner of another.',
      sourceNote: 'Based on the Section 5 study-book topics on the box model, display, positioning and centring, checked against MDN. The reader card is an original example. Fonts, favicons and the full personal site project are not covered here.',
      sources: [
        { label: 'Section 5 · Intermediate CSS (Drive PDF)', url: 'https://drive.google.com/file/d/1vYBOPzwt8vdS_6pDgK_2ALA1Hq83sEOQ/view' },
        { label: 'MDN · display', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/display' },
        { label: 'MDN · position', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/position' },
        { label: 'MDN · box-sizing', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/box-sizing' },
        { label: 'MDN · margin', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/margin' }
      ],
      taskTitle: 'Put the tags on one line.', taskText: 'In style.css, add display: inline-block to .tag. Run the preview and compare the three tags before and after.',
      challengeTitle: 'Lay out the reader card.', challengeText: 'Centre the card at 260px wide, keep the tags on one line, and pin the badge to the top right corner.',
      parts: [
        '<p>You can already change the space inside a box. Now you decide where the box goes.</p><p>Most layout puzzles are one of three questions.</p><ul><li>How wide is this box, really?</li><li>Why does it take a whole line?</li><li>How do I put this in that corner?</li></ul>' +
        codeBlock('.reader {\n  width: 260px;\n  margin: 0 auto;\n}', 'style.css') +
        principle('Everything on the page is a box. Layout is deciding its size, its neighbours and its place.') +
        '<p>You will answer all three on one small card about a reader.</p>',

        '<p><code>display</code> decides how a box shares a line with its neighbours.</p>' +
        model([['block', 'Takes the whole line<br>Obeys width'], ['inline', 'Sits in the line of text<br>Ignores width'], ['inline-block', 'Sits in the line<br>Obeys width'], ['none', 'Not on the page<br>Takes no space']]) +
        '<p>Headings, paragraphs, lists and <code>main</code> start as block. <code>span</code>, <code>a</code> and <code>strong</code> start as inline. You can change any of them.</p>' +
        '<p><code>position</code> decides where a box is measured from.</p><ul><li><code>static</code> is the normal place. Every box starts here.</li><li><code>relative</code> moves a box from its own normal place. Its old space stays reserved.</li><li><code>absolute</code> lifts a box out of the page. It is measured from its nearest <strong>positioned</strong> ancestor, and nothing keeps its space.</li></ul><p>A positioned ancestor is an outer element whose <code>position</code> is anything except <code>static</code>.</p>',

        '<p>First, the size. In plain CSS, <code>width</code> means the content only. Padding and border are added on top.</p>' +
        codeBlock('.reader {\n  width: 260px;\n  padding: 20px;\n  border: 2px solid #9db8cf;\n}\n\n/* 260 + 20 + 20 + 2 + 2 = 304px wide */', 'style.css', false) +
        '<p><code>box-sizing: border-box</code> changes that sum: 260px then includes the padding and border. Many sites set it for every element, and <strong>the Web Studio preview does too</strong>. So in practice here, 260px is the full width.</p>' +
        '<p>Next, the centre. A block that is narrower than its parent has room left over.</p>' + codeBlock('margin: 0 auto;', 'style.css', false) +
        '<p><code>0</code> is the top and bottom. <code>auto</code> shares the leftover room between left and right.</p><p>Last, the corner. It takes two rules.</p>' +
        codeBlock('.reader {\n  position: relative;\n}\n\n.badge {\n  position: absolute;\n  top: 12px;\n  right: 12px;\n}', 'style.css') +
        '<p><code>relative</code> on the card does not move it. It makes the card the thing the badge is measured from.</p>',

        '<p>This lesson has its own page. Open practice shows it, and keeps the code from your other lessons.</p>' +
        task('Put the tags on one line.', 'Add <code>display: inline-block;</code> inside the <code>.tag</code> rule. Run the preview before and after.') +
        '<ol><li>Before: each tag is a list item with its own line.</li><li>After: the three tags sit side by side, each as wide as its word.</li><li>Now add <code>width: 80px;</code> to <code>.tag</code>. All three become equal.</li><li>Change <code>inline-block</code> to <code>inline</code>. The width stops working.</li></ol><p>Put <code>inline-block</code> back when you have seen it.</p>',

        '<p>This badge is inside the card. The card has no <code>position</code> rule.</p>' +
        codeBlock('.reader {\n  width: 260px;\n  margin: 100px auto;\n}\n\n.badge {\n  position: absolute;\n  top: 12px;\n  right: 12px;\n}', 'style.css', false) +
        '<p><strong>Where does the badge appear?</strong></p>',

        '<h3>Centring a box that fills the line</h3><p><code>margin: 0 auto</code> needs leftover room. A block with no <code>width</code> or <code>max-width</code> already fills its parent, so nothing seems to happen.</p>' +
        '<h3>Using margin auto on an inline box</h3><p>It works on block boxes. To centre words, or inline-block boxes, set <code>text-align: center</code> on their parent.</p>' +
        '<h3>Absolute without a relative parent</h3>' + codeBlock('/* The badge leaves the card */\n.badge { position: absolute; top: 12px; right: 12px; }\n\n/* The badge stays in the card */\n.reader { position: relative; }\n.badge { position: absolute; top: 12px; right: 12px; }', 'style.css', false) +
        '<h3>Building a whole page with absolute</h3><p>Absolute boxes ignore each other, so they overlap when the text or the screen changes. Keep it for small things on top of a box, such as a badge or a close button.</p>' +
        '<h3>float for layout</h3><p>You will see <code>float</code> in older code. Its job is to let text wrap around a picture.</p>',

        '<p>Use all three ideas on the same card.</p>' +
        task('The reader card', 'Make the card 260px wide and centred. Put the tags on one line. Pin the badge 12px from the card’s top and right edges.', 'challenge') +
        hint('Give me a hint', '<p>Work in this order: size, centre, tags, badge. The card needs three new lines: <code>position</code>, <code>width</code> and <code>margin</code>.</p>') +
        hint('Show the changed rules', codeBlock('.reader {\n  position: relative;\n  width: 260px;\n  margin: 0 auto;\n}\n\n.tag {\n  display: inline-block;\n}\n\n.badge {\n  position: absolute;\n  top: 12px;\n  right: 12px;\n}', 'style.css', false)) +
        '<p>Then remove <code>position: relative</code> for one run and watch where the badge goes. Put it back afterwards.</p>',

        '<ul><li>Plain <code>width</code> is the content only. With <code>border-box</code> it includes padding and border.</li><li><code>block</code> takes the line, <code>inline</code> sits in it, <code>inline-block</code> sits in it and keeps its size.</li><li><code>margin: 0 auto</code> centres a block that is narrower than its parent.</li><li><code>absolute</code> is measured from the nearest positioned ancestor. <code>relative</code> on the parent makes it that ancestor.</li></ul>' +
        principle('When a box is in the wrong place, ask what it is being measured from.') +
        '<p>A paper sketch with the numbers written on it solves most layout puzzles faster than trying values.</p>'
      ],
      prediction: { options: ['In the top right corner of the card', 'In the top right corner of the page', 'Where it was, inside the text'], answer: 1, correct: 'Yes. No ancestor is positioned, so the badge is measured from the page. The card sits 100px lower.', wrong: 'Look for a positioned ancestor. The card has no position rule, so what is left to measure from?' },
      quiz: [
        { q: 'In plain CSS, a box has width: 200px, 10px of padding and a 5px border all round. How wide is it on the page?', a: ['200px', '230px', '215px'], correct: 1, why: '200 + 10 + 10 + 5 + 5 = 230. Padding and border are on both sides.' },
        { q: 'With box-sizing: border-box, how wide is that same box?', a: ['200px', '230px', '170px'], correct: 0, why: 'border-box puts padding and border inside the 200px. The content gets 170px.' },
        { q: 'You want links side by side, each 120px wide. Which display?', a: ['inline', 'block', 'inline-block'], correct: 2, why: 'inline ignores width and block takes the whole line. inline-block shares the line and obeys width.' },
        { q: 'margin: 0 auto does nothing to your block. What is the likely reason?', a: ['It has no width, so it already fills the line', 'auto only works with padding', 'It needs position: absolute'], correct: 0, why: 'auto shares out leftover room. A block with no width leaves none.' },
        { q: 'What does position: relative on a card do for an absolute badge inside it?', a: ['It moves the card down', 'It makes the card the box the badge is measured from', 'It hides the badge'], correct: 1, why: 'An absolute box looks for its nearest positioned ancestor. relative makes the card one, without moving it.' }
      ]
    },

    drills: {
      match: { ask: 'How does each box behave?', choices: ['Takes the whole line', 'In the line, ignores width', 'In the line, obeys width'],
        rows: [{ term: 'display: block', answer: 0 }, { term: 'display: inline', answer: 1 }, { term: 'display: inline-block', answer: 2 }],
        why: 'inline-block is the mix: it shares a line like inline and takes a size like block.' },
      drills: [
        { name: 'box-width-sum', title: 'Width is a sum',
          concept: 'In plain CSS the box on the page is <b>width + padding + border</b>, counting both sides.',
          d1: { kind: 'Fill the blank', ask: 'Make width include the padding and border.', code: '.reader {\n  width: 260px;\n  padding: 20px;\n  {{1}}: {{2}};\n}',
            blanks: [{ a: 'box-sizing', lures: ['display'] }, { a: 'border-box', lures: ['content-box'] }],
            why: '<code>border-box</code> keeps the whole box at 260px. <code>content-box</code> is the normal sum.' },
          d2: { kind: 'Spot the bug', ask: 'In plain CSS, two of these should fit side by side in 400px. Why do they not?', code: '.half {\n  width: 200px;\n  padding: 10px;\n}',
            options: ['Each box is really 220px wide.', 'width cannot be exactly half.', 'padding needs a colour.'], answer: 0,
            why: '200 + 10 + 10 = 220, and two of those need 440px. <code>border-box</code> would fix it.' } },
        { name: 'centre-with-auto', title: 'auto shares the leftover room',
          concept: 'A block with a <b>width</b> and <code>margin: 0 auto</code> sits in the middle of its parent.',
          d1: { kind: 'Fill the blank', ask: 'Centre a 260px card.', code: '.reader {\n  {{1}}: 260px;\n  margin: {{2}} {{3}};\n}',
            blanks: [{ a: 'width', lures: ['padding'] }, { a: '0', lures: ['center'] }, { a: 'auto', lures: [] }],
            why: 'The width leaves room, and <code>auto</code> splits it. <code>center</code> is not a margin value.' },
          d2: { kind: 'Spot the bug', ask: 'The span does not move to the middle. Why?', code: 'span {\n  width: 100px;\n  margin: 0 auto;\n}',
            options: ['A span is inline, so width and auto margins do not centre it.', 'margin needs four values.', '100px is too narrow.'], answer: 0,
            why: 'Change it to <code>display: block</code>, or set <code>text-align: center</code> on its parent.' } },
        { name: 'absolute-needs-relative', title: 'Absolute needs something to measure from',
          concept: '<code>absolute</code> is measured from the nearest ancestor that is <b>positioned</b>.',
          d1: { kind: 'Fill the blank', ask: 'Pin the badge to the card’s corner.', code: '.reader { position: {{1}}; }\n.badge {\n  position: {{2}};\n  top: 12px;\n  {{3}}: 12px;\n}',
            blanks: [{ a: 'relative', lures: ['static'] }, { a: 'absolute', lures: ['center'] }, { a: 'right', lures: [] }],
            why: 'The card becomes the reference, and the badge is placed against its top and right edges.' },
          d2: { kind: 'Spot the bug', ask: 'top does nothing here. Why?', code: '.badge {\n  top: 12px;\n}',
            options: ['top needs a percentage.', 'The badge is static, and static boxes ignore top.', 'top only works on images.'], answer: 1,
            why: 'Every box starts as <code>static</code>. Set <code>position</code> first, then <code>top</code> means something.' } }
      ]
    },

    exercise: {
      id: 'css-reader-card', title: 'Lay out the reader card',
      goal: 'In style.css, make .reader 260px wide and centred. Put each .tag on the same line with inline-block. Pin .badge 12px from the card’s top and right edges.',
      hints: [
        'Take one box at a time. For .reader, set a width first, then let the side margins share the room that is left.',
        'The tags are list items, so they start with a line each. display: inline-block lets them share one.',
        'The badge needs position: absolute with top and right. The card needs position: relative, or the badge is measured from the page.'
      ],
      starter: { html: html, css: base({ reader: '', tag: '', badge: '' }), js: '' },
      solution: { html: html, css: base({ reader: '  position: relative;\n  width: 260px;\n  margin: 0 auto;\n', tag: '  display: inline-block;\n', badge: '  position: absolute;\n  top: 12px;\n  right: 12px;\n' }), js: '' },
      checks: [
        { id: 'width', sel: 'main.reader', op: 'css', prop: 'width', eq: '260px', expect: '260px', label: 'The card is 260px wide', why: 'Set width: 260px on .reader. The preview uses border-box, so that includes the padding and border.' },
        { id: 'centred', sel: 'main.reader', op: 'centred', expect: 'The same room on both sides', label: 'The card is centred', why: 'margin: 0 auto shares the leftover room equally. It needs a width, or there is no room to share.' },
        { id: 'tags', sel: '.reader .tag', op: 'count', n: 3, expect: '3 found', label: 'The three tags are still there', why: 'Keep the HTML as it is. This exercise is about style.css.' },
        { id: 'tag-display', sel: '.reader .tag', op: 'css', prop: 'display', eq: 'inline-block', expect: 'inline-block', label: 'The tags share a line', why: 'inline-block lets each tag sit beside the next and keep its padding.' },
        { id: 'card-position', sel: 'main.reader', op: 'css', prop: 'position', eq: 'relative', expect: 'relative', label: 'The card is the reference for the badge', why: 'position: relative on the card makes it the positioned ancestor. It does not move the card.' },
        { id: 'badge-position', sel: '.reader .badge', op: 'css', prop: 'position', eq: 'absolute', expect: 'absolute', label: 'The badge is lifted out of the line', why: 'position: absolute lets top and right place the badge.' },
        { id: 'badge-top', sel: '.reader .badge', op: 'css', prop: 'top', eq: '12px', expect: '12px', label: 'The badge is 12px from the top', why: 'Set top: 12px on .badge.' },
        { id: 'badge-right', sel: '.reader .badge', op: 'css', prop: 'right', eq: '12px', expect: '12px', label: 'The badge is 12px from the right', why: 'Set right: 12px on .badge.' }
      ],
      visualReview: 'Run the preview. The card should sit in the middle, with three tags in a row and the badge inside its top right corner. Check that the badge does not cover the heading.'
    }
  });
})();
