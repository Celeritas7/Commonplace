/* Authored quiz bank — Web Studio · CSS: Give your content room to breathe. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ.css; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {}).css = [
  { type: 'mcq', ask: 'In this rule, which part is the property?', code: '.card {\n  padding: 24px;\n}',
    options: ['padding', '.card', '24px', 'the braces'], answer: 0, html: false,
    why: '<code>.card</code> is the selector, <code>padding</code> the property (what to change) and <code>24px</code> the value (how much).' },
  { type: 'mcq', ask: 'What happens to the space inside the card after this change?', code: '/* Before */\n.card { padding: 24px; }\n/* After */\n.card { padding: 32px; }',
    options: ['It grows on all four sides', 'It grows on the top only', 'The card moves 32px to the right', 'The heading text gets larger'], answer: 0, html: false,
    why: 'A single padding value applies to all four sides, and padding is space inside the box. The text size does not change.' },
  { type: 'mcq', ask: 'This rule does nothing on the page. Why?', code: 'card {\n  padding: 24px;\n}',
    options: ['Without the dot it looks for an element named card, not class="card"', 'padding needs quotation marks', 'Rules must be on one line', 'card is a reserved word'], answer: 0, html: false,
    why: '<code>.card</code> selects a class. <code>card</code> selects an element named card, which this page does not have.' },
  { type: 'mcq', ask: 'Which declaration is invalid?',
    options: ['padding: 24;', 'padding: 0;', 'padding: 24px;', 'border-radius: 12px;'], answer: 0, html: false,
    why: 'A nonzero length needs a unit such as <code>px</code>. Zero can be written without one.' },
  { type: 'mcq', ask: 'You want more room between the card’s edge and its heading. Which property?',
    options: ['padding', 'margin', 'color', 'border-radius'], answer: 0, html: false,
    why: 'Padding is inside the border, between the content and the edge. Margin is outside the border, between this box and its neighbours.' },
  { type: 'fill', ask: 'Give the card 32px of inner space and 12px rounded corners.', code: '.{{1}} {\n  {{2}}: 32px;\n  {{3}}: 12px;\n}',
    blanks: ['card', 'padding', 'border-radius'] },
  { type: 'fill', ask: 'Complete the rule.', text: 'The {{1}} separates a property from its value, and the {{2}} ends the declaration.',
    blanks: [{ a: 'colon', alt: [':'] }, { a: 'semicolon', alt: [';'] }] },
  { type: 'match', ask: 'Match each part of the box model to where it sits',
    pairs: { 'content': 'the heading and paragraph themselves', 'padding': 'space between the content and the border', 'border': 'the line around the padding', 'margin': 'space outside the border' } },
  { type: 'match', ask: 'Match each selector to what it selects',
    pairs: { '.card': 'every element with class="card"', '#counter': 'the one element with id="counter"', 'p': 'every paragraph element' } }
];
