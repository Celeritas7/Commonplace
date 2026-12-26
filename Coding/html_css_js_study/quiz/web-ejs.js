/* Authored quiz bank — Web Studio · EJS templates. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['ejs'] = [
  { type: 'mcq', ask: 'What is a template?',
    options: ['A page with gaps for data', 'A finished picture', 'A list of users', 'A second server'], answer: 0, html: false,
    why: 'The server fills the gaps and sends plain HTML.' },
  { type: 'mcq', ask: 'Which tag runs code but writes nothing?',
    options: ['<% %>', '<%= %>', '<%- %>', '<p> </p>'], answer: 0, html: false,
    why: 'Use it for <code>if</code> and loops. The equals and minus tags both write something.' },
  { type: 'mcq', ask: 'teas has four items. How many li elements appear?', code: '<% teas.forEach((tea) => { %>\n  <li><%= tea %></li>\n<% }) %>',
    options: ['Four', 'One', 'Five', 'None'], answer: 0, html: false,
    why: 'What stands between the two code tags is written once for each item.' },
  { type: 'mcq', ask: 'Why is &lt;%- comment %&gt; dangerous for a visitor’s words?',
    options: ['They could hold a script, and it would run', 'They could be too short', 'It hides the comment', 'It sends an email'], answer: 0, html: false,
    why: 'The minus sign writes real HTML. The equals sign turns the signs into harmless text.' },
  { type: 'mcq', ask: 'Where does Express look for books.ejs when you call res.render("books.ejs")?',
    options: ['In the folder views', 'In the folder public', 'On the internet', 'In package.json'], answer: 0, html: false,
    why: 'That is the usual place. <code>public</code> is for CSS and pictures.' },
  { type: 'fill', ask: 'Show a line only when the basket is empty.', code: '<% {{1}} (basket.{{2}} === 0) { %>\n  <p>Nothing here yet.</p>\n<% {{3}} %>',
    blanks: ['if', 'length', '}'] },
  { type: 'fill', ask: 'Fill the template tea.ejs with a name.', code: 'app.get("/tea", (req, res) => {\n  res.{{1}}("{{2}}", { name: "Mint" });\n});',
    blanks: ['render', 'tea.ejs'] },
  { type: 'match', ask: 'Match each piece to its job',
    pairs: { 'include': 'brings in a shared piece', 'partial': 'a piece used by many pages', 'forEach': 'repeats for each item', 'scope': 'where a variable can be used' } }
];
