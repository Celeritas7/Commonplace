/* Authored quiz bank — Web Studio · JavaScript: jQuery. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['jquery'] = [
  { type: 'mcq', ask: 'What is $ in jQuery?',
    options: ['A short name for the jQuery function', 'A sign for money', 'A CSS selector', 'A kind of variable'], answer: 0, html: false,
    why: '<code>$("p")</code> and <code>jQuery("p")</code> do the same thing.' },
  { type: 'mcq', ask: 'Which line is the same as document.querySelector("#box").classList.add("big")?',
    options: ['$("#box").addClass("big")', '$("#box").addClass(".big")', '$("box").class("big")', '$("#box").css("big")'], answer: 0, html: false,
    why: '<code>addClass</code> takes only the name of the class, without a dot.' },
  { type: 'mcq', ask: 'What is different about jquery.min.js?',
    options: ['Spaces and long names are removed', 'It has fewer features', 'It works only on phones', 'It is a stylesheet'], answer: 0, html: false,
    why: 'A minified file does the same work but downloads faster.' },
  { type: 'mcq', ask: 'The page has five buttons. How many change?', code: '$("button").text("OK");',
    options: ['Five', 'One', 'None', 'Four'], answer: 0, html: false,
    why: 'The method goes to every element that was found, without a loop.' },
  { type: 'mcq', ask: 'You show a name that a visitor typed. Which is the safe choice?',
    options: ['.text(name)', '.html(name)', '.append(name)', '.attr(name)'], answer: 0, html: false,
    why: '<code>.text()</code> shows it as plain words. <code>.html()</code> and <code>.append()</code> could turn it into real HTML.' },
  { type: 'fill', ask: 'Fade the menu in or out on each press.', code: '$("#open").{{1}}("click", () => {\n  $("#menu").{{2}}();\n});',
    blanks: ['on', 'fadeToggle'] },
  { type: 'fill', ask: 'Read the text box, then empty it.', code: 'const word = $("#word").{{1}}();\n$("#word").val({{2}});',
    blanks: ['val', '""'] },
  { type: 'match', ask: 'Match each method to its job',
    pairs: { '.append()': 'adds something at the end', '.remove()': 'takes an element off the page', '.attr()': 'reads or changes an attribute', '.css()': 'reads or changes a style' } }
];
