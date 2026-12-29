/* Authored quiz bank — Web Studio · Putting it together. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['full-stack'] = [
  { type: 'mcq', ask: 'A visitor opens a list. What happens first?',
    options: ['The browser sends a request to the server', 'The database makes a page', 'The template asks the browser', 'The form is sent'], answer: 0, html: false,
    why: 'Everything starts with a request. Then the server asks the database and fills the template.' },
  { type: 'mcq', ask: 'Why does the app keep its items in a database, not in an array?',
    options: ['They are still there after a restart', 'An array cannot hold text', 'A database is prettier', 'Express forbids arrays'], answer: 0, html: false,
    why: 'An array lives in the memory of the running program and is lost when it stops.' },
  { type: 'mcq', ask: 'What does this answer tell the browser?', code: 'res.redirect("/lists/home");',
    options: ['Ask for /lists/home next', 'Send the form again', 'Close the page', 'Save the list'], answer: 0, html: false,
    why: 'The status is 302. The browser then sends a new request with GET.' },
  { type: 'mcq', ask: 'A visitor reloads after adding an item, and it is there twice. What was missing?',
    options: ['A redirect after saving', 'A second template', 'A longer name', 'A hidden field'], answer: 0, html: false,
    why: 'Without it, the page came from the POST, and reloading sends the form again.' },
  { type: 'mcq', ask: 'Why should a link (GET) never delete anything?',
    options: ['Browsers and search engines may open links by themselves', 'GET is too slow', 'A link has no colour', 'GET works only once'], answer: 0, html: false,
    why: 'GET is for showing. Use a form with POST to change something.' },
  { type: 'fill', ask: 'Show the photos of one album.', code: 'const photos = await Photo.{{1}}({ album: req.{{2}}.name });\nres.{{3}}("album", { photos: photos });',
    blanks: ['find', 'params', 'render'] },
  { type: 'fill', ask: 'Save a photo, then send the visitor back.', code: '{{1}} Photo.create({ title: req.body.title });\nres.{{2}}("/albums/summer");',
    blanks: ['await', 'redirect'] },
  { type: 'match', ask: 'Match each piece to its job',
    pairs: { 'route': 'decides what to do', 'model': 'talks to the database', 'template': 'writes the page', 'hidden field': 'carries the id' } }
];
