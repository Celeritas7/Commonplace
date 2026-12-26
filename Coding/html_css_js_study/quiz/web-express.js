/* Authored quiz bank — Web Studio · Express. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['express'] = [
  { type: 'mcq', ask: 'What does a server do?',
    options: ['Waits for requests and answers them', 'Draws the page on your screen', 'Stores your passwords in the browser', 'Checks your spelling'], answer: 0, html: false,
    why: 'The browser draws. The server sends it something to draw.' },
  { type: 'mcq', ask: 'What is req.params.city for /weather/lisbon?', code: 'app.get("/weather/:city", show);',
    options: ['"lisbon"', '":city"', '"weather"', 'undefined'], answer: 0, html: false,
    why: 'The colon marks a piece that may change, and names it.' },
  { type: 'mcq', ask: 'Which status code says that the server’s own code failed?',
    options: ['500', '404', '201', '200'], answer: 0, html: false,
    why: '404 means nothing was found. 200 and 201 mean it worked.' },
  { type: 'mcq', ask: 'You open http://localhost:3000. What is 3000?',
    options: ['The port', 'The status code', 'The number of visitors', 'The path'], answer: 0, html: false,
    why: 'One computer can run several servers. Each one listens at its own port.' },
  { type: 'mcq', ask: 'What is middleware?',
    options: ['A step a request passes through before its route', 'A cable', 'The middle of a page', 'A database'], answer: 0, html: false,
    why: '<code>app.use</code> adds such a step, for example to read a form.' },
  { type: 'fill', ask: 'Make a server that answers the home page.', code: 'const app = {{1}}();\napp.{{2}}("/", (req, res) => {\n  res.{{3}}("Hello");\n});',
    blanks: ['express', 'get', 'send'] },
  { type: 'fill', ask: 'Answer a form that sends POST, and say that something was made.', code: 'app.{{1}}("/notes", (req, res) => {\n  res.{{2}}(201).send("Saved: " + req.{{3}}.text);\n});',
    blanks: ['post', 'status', 'body'] },
  { type: 'match', ask: 'Match each piece to its job',
    pairs: { 'req': 'what the visitor asks', 'res': 'what you send back', 'route': 'a method, a path and a function', 'localhost': 'this computer' } }
];
