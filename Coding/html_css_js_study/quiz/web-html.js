/* Authored quiz bank — Web Studio · HTML: Structure a reading card. Format: _lib/quiz/README.md
   One bank per Web Studio lesson. The app page (index.html) holds all three lessons, so each file also files its
   bank under window.WEB_STUDIO_QUIZ and the app sets window.CP_QUIZ_BANK to the open lesson's bank. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {}).html = [
  { type: 'mcq', ask: 'Which three pieces together make one element?', code: '<h1>My study desk</h1>',
    options: ['Opening tag, content, closing tag', 'Tag name, colour, size', 'Heading, paragraph, button', 'Selector, property, value'], answer: 0, html: false,
    why: 'Most elements wrap their content between an opening tag and a matching closing tag. Selector, property and value are the parts of a CSS rule.' },
  { type: 'mcq', ask: 'Which words will the browser treat as the main heading?', code: '<p>Three books for this month.</p>\n<h1>My reading list</h1>',
    options: ['My reading list', 'Three books for this month.', 'Both lines, because the first line comes first', 'Neither line: headings need CSS'], answer: 0, html: false,
    why: 'The <code>h1</code> element gives the heading role, wherever it sits. Order on the page does not change which element is the heading.' },
  { type: 'mcq', ask: 'What is wrong with this line?', code: '<h1>My study desk</p>',
    options: ['The closing tag does not match the opening tag', 'h1 cannot hold text', 'The text needs quotation marks', 'Nothing: the browser shows it correctly'], answer: 0, html: false,
    why: 'An <code>h1</code> must close with <code>&lt;/h1&gt;</code>. Browsers try to repair broken markup, so a page can look fine and still have an unintended structure.' },
  { type: 'mcq', ask: 'Why choose h1 for the main heading instead of a large paragraph?',
    options: ['It tells browsers and assistive technology that this is the heading', 'It is the only way to make text bigger', 'Paragraphs cannot be styled', 'h1 loads faster'], answer: 0, html: false,
    why: 'HTML describes meaning. Size is presentation and belongs to CSS; choose <code>h1</code> for the heading role, not for its default size.' },
  { type: 'fill', ask: 'Complete the reading card.', code: '<{{1}} class="card">\n  <h1>My reading list</{{2}}>\n  <{{3}}>Three books for this month.</p>\n</main>',
    blanks: ['main', 'h1', 'p'] },
  { type: 'fill', ask: 'Add a button labelled Start reading.', code: '<{{1}}>Start reading</{{2}}>',
    blanks: ['button', 'button'] },
  { type: 'fill', ask: 'Complete the rule.', text: 'HTML describes {{1}} and meaning. CSS controls {{2}}. JavaScript adds {{3}}.',
    blanks: [{ a: 'structure', alt: ['structure.'] }, { a: 'presentation', alt: ['appearance', 'style', 'styling'] }, { a: 'behaviour', alt: ['behavior', 'interaction'] }] },
  { type: 'match', ask: 'Match each element to its role',
    pairs: { 'main': 'the page’s main content area', 'h1': 'the main heading', 'p': 'a paragraph of text', 'button': 'a control a person can press' } }
];
