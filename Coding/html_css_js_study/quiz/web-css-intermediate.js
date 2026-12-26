/* Authored quiz bank — Web Studio · CSS: Boxes and position. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['css-intermediate'] = [
  { type: 'mcq', ask: 'In plain CSS, how wide is this box on the page?', code: '.box {\n  width: 300px;\n  padding: 20px;\n  border: 5px solid;\n}',
    options: ['350px', '300px', '325px', '340px'], answer: 0, html: false,
    why: '300 + 20 + 20 + 5 + 5. Padding and border count on both sides.' },
  { type: 'mcq', ask: 'Setting a width on this span changes nothing. Why?', code: 'span { width: 200px; }',
    options: ['A span is inline, and inline boxes ignore width', 'span needs a class first', '200px is wider than the text', 'width only works on images'], answer: 0, html: false,
    why: 'Give it <code>display: inline-block</code> to stay in the line and take a width.' },
  { type: 'mcq', ask: 'What is different between these two after they are hidden or moved?', code: '.a { display: none; }\n.b { position: relative; top: 40px; }',
    options: ['.a leaves no space; .b keeps its old space', 'Both leave no space', '.a keeps its space; .b does not', 'Both keep their old space'], answer: 0, html: false,
    why: '<code>display: none</code> removes the box from the layout. A relative box moves, but its normal place stays reserved.' },
  { type: 'mcq', ask: 'A close button should sit in the corner of a dialog. Which pair of rules does it?',
    options: ['Dialog relative, button absolute', 'Dialog absolute, button static', 'Dialog static, button relative', 'Both float: right'], answer: 0, html: false,
    why: 'The button is lifted out and measured from the dialog, because the dialog is its positioned ancestor.' },
  { type: 'mcq', ask: 'Which rule centres a block that is 400px wide?',
    options: ['margin: 0 auto;', 'padding: auto;', 'text-align: center; on the block', 'margin: center;'], answer: 0, html: false,
    why: '<code>auto</code> side margins share the room that is left. <code>text-align</code> would centre the words inside the block, not the block.' },
  { type: 'fill', ask: 'Pin the badge to the corner of its card.', code: '.card { {{1}}: relative; }\n.badge {\n  position: {{2}};\n  top: 0;\n  {{3}}: 0;\n}',
    blanks: ['position', 'absolute', { a: 'right', alt: ['left'] }] },
  { type: 'fill', ask: 'Make every width include padding and border.', code: '* {\n  {{1}}: {{2}};\n}',
    blanks: ['box-sizing', 'border-box'] },
  { type: 'match', ask: 'Match each value to what it does',
    pairs: { 'block': 'takes the whole line', 'inline': 'sits in the text and ignores width', 'none': 'is not on the page at all', 'static': 'stays in its normal place' } }
];
