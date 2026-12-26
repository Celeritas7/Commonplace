/* Authored quiz bank — Web Studio · CSS: Web design. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['web-design'] = [
  { type: 'mcq', ask: 'Which pair is the hardest to read?',
    options: ['Light grey on white', 'Black on white', 'White on dark blue', 'Dark green on cream'], answer: 0, html: false,
    why: 'Both colours are light, so the contrast is low. The other pairs put dark against light.' },
  { type: 'mcq', ask: 'What contrast ratio may a large heading go down to?',
    options: ['3 to 1', '4.5 to 1', '1 to 1', '7 to 1'], answer: 0, html: false,
    why: 'Large text is easier to read, so WCAG allows 3 to 1. Ordinary text needs 4.5 to 1.' },
  { type: 'mcq', ask: 'Why write line-height without a unit?', code: 'p { line-height: 1.5; }',
    options: ['It follows the text size', 'It is shorter to type', 'Units are not allowed there', 'It makes the text bold'], answer: 0, html: false,
    why: 'The number is multiplied by the text size, so it still fits when the size changes.' },
  { type: 'mcq', ask: 'A form marks wrong fields only by turning them red. What is the problem?',
    options: ['Some people cannot see the difference', 'Red is unlucky', 'Forms may not use colour', 'It is too slow'], answer: 0, html: false,
    why: 'Add a word or a symbol as well, so colour is never the only sign.' },
  { type: 'mcq', ask: 'A shop hides the “No, thanks” link in tiny pale text. What is this called?',
    options: ['A dark pattern', 'A media query', 'Hierarchy', 'A serif'], answer: 0, html: false,
    why: 'A dark pattern pushes people into something they did not choose.' },
  { type: 'fill', ask: 'Keep an article comfortable on a wide screen.', code: 'article {\n  {{1}}: 1.5;\n  {{2}}: 600px;\n}',
    blanks: ['line-height', 'max-width'] },
  { type: 'fill', ask: 'Name a font, with a general family as the safe choice.', code: 'body {\n  {{1}}: Arial, {{2}};\n}',
    blanks: ['font-family', 'sans-serif'] },
  { type: 'match', ask: 'Match each design word to its meaning',
    pairs: { 'contrast': 'how far apart two colours are in lightness', 'hierarchy': 'the order in which things are noticed', 'accent': 'a colour kept for the important things', 'serif': 'a letter shape with small feet' } }
];
