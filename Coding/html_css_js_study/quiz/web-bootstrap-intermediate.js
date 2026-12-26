/* Authored quiz bank — Web Studio · CSS: Cards and priority. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['bootstrap-intermediate'] = [
  { type: 'mcq', ask: 'What colour is a link inside .menu?', code: '.menu a { color: green; }\na { color: red; }',
    options: ['Green', 'Red', 'Blue', 'Black'], answer: 0, html: false,
    why: 'The first selector has a class and a tag. The second has only a tag, so coming later does not help it.' },
  { type: 'mcq', ask: 'Two overlapping boxes both have position: absolute. A has z-index 3 and B has z-index 7. Which is in front?',
    options: ['B', 'A', 'The larger box', 'Neither'], answer: 0, html: false,
    why: 'Within the same parent, the higher number is in front.' },
  { type: 'mcq', ask: 'Which class adds the space inside a Bootstrap card?',
    options: ['card-body', 'card', 'card-title', 'container'], answer: 0, html: false,
    why: '<code>card</code> draws the box. <code>card-body</code> is the padded part inside it.' },
  { type: 'mcq', ask: 'How large is the text on a 600px screen?', code: 'p { font-size: 16px; }\n@media (min-width: 768px) {\n  p { font-size: 20px; }\n}',
    options: ['16px', '20px', '36px', '18px'], answer: 0, html: false,
    why: '600px is below 768px, so the media query does not apply.' },
  { type: 'mcq', ask: 'A Bootstrap carousel shows nothing at all. What is a likely cause?',
    options: ['No slide has the class active', 'It has too many slides', 'The slides have text', 'It is inside a container'], answer: 0, html: false,
    why: 'Exactly one slide must start with <code>active</code>, or none is visible.' },
  { type: 'fill', ask: 'Make the title larger from 992px.', code: '{{1}} ({{2}}: 992px) {\n  .title { font-size: 48px; }\n}',
    blanks: ['@media', 'min-width'] },
  { type: 'fill', ask: 'Put the badge in front of a photo with z-index 1.', code: '.badge {\n  {{1}}: absolute;\n  {{2}}: 2;\n}',
    blanks: ['position', 'z-index'] },
  { type: 'match', ask: 'Match each selector to what it finds',
    pairs: { '.card.new': 'one element with both classes', '.card .new': 'something new inside a card', '.card, .new': 'every card and everything new', '#card': 'the element with that id' } }
];
