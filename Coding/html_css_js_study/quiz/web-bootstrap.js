/* Authored quiz bank — Web Studio · CSS: Bootstrap grid. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['bootstrap'] = [
  { type: 'mcq', ask: 'How many parts wide is a Bootstrap row?',
    options: ['12', '10', '6', '100'], answer: 0, html: false,
    why: '12 divides evenly by 2, 3, 4 and 6, so common layouts come out as whole numbers.' },
  { type: 'mcq', ask: 'On a 1000px laptop, how much of the row does this column take?', code: '<div class="col-12 col-md-3">…</div>',
    options: ['A quarter', 'All of it', 'A third', 'Half'], answer: 0, html: false,
    why: 'From 768px the md class takes over: 3 of 12 parts is a quarter. Below that it is the full line.' },
  { type: 'mcq', ask: 'Which class keeps a layout the full width of the screen at every size?',
    options: ['container-fluid', 'container', 'row', 'col-12'], answer: 0, html: false,
    why: '<code>container</code> has a maximum width at each screen size. <code>container-fluid</code> has none.' },
  { type: 'mcq', ask: 'Columns stack on a phone and sit side by side on a laptop. Which class name says so?',
    options: ['col-md-6', 'col-6', 'row-6', 'btn-md'], answer: 0, html: false,
    why: 'The size in the middle means from that width and up. <code>col-6</code> would be half on phones too.' },
  { type: 'mcq', ask: 'An example with data-toggle does nothing on a Bootstrap 5 page. Why?',
    options: ['Version 5 calls it data-bs-toggle', 'Version 5 has no menus', 'It must be written in CSS', 'It needs an id'], answer: 0, html: false,
    why: 'Bootstrap 5 added <code>bs</code> to its data attributes. The example was written for version 4.' },
  { type: 'fill', ask: 'Build a page with two halves on a laptop.', code: '<main class="{{1}}">\n  <div class="{{2}}">\n    <div class="{{3}}">Left</div>\n    <div class="col-md-6">Right</div>\n  </div>\n</main>',
    blanks: ['container', 'row', 'col-md-6'] },
  { type: 'fill', ask: 'Style a link as a blue button.', code: '<a class="{{1}} {{2}}" href="#start">Start</a>',
    blanks: ['btn', 'btn-primary'] },
  { type: 'match', ask: 'Match each size to the width where it starts',
    pairs: { 'sm': '576px', 'md': '768px', 'lg': '992px', 'xl': '1200px' } }
];
