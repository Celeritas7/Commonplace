/* Authored quiz bank — Web Studio · Your own REST API. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['rest-api'] = [
  { type: 'mcq', ask: 'Which address fits the habits of REST for one song?',
    options: ['/songs/7', '/getSong?number=7', '/songs/show/7/now', '/deleteSong7'], answer: 0, html: false,
    why: 'The address names the thing. The method says what to do.' },
  { type: 'mcq', ask: 'What is the difference between PUT and PATCH?',
    options: ['PUT replaces everything, PATCH changes a part', 'PUT is newer', 'PATCH only reads', 'There is none'], answer: 0, html: false,
    why: 'With PUT, fields that you leave out are lost.' },
  { type: 'mcq', ask: 'What does status 204 say?',
    options: ['Done, and there is nothing to send', 'Not found', 'Something new was made', 'The server broke'], answer: 0, html: false,
    why: 'It fits a DELETE that worked.' },
  { type: 'mcq', ask: 'A program sends a song without a title. Who made the mistake, and which status says so?',
    options: ['The sender: 400', 'The server: 500', 'Nobody: 200', 'The sender: 201'], answer: 0, html: false,
    why: 'Numbers from 400 mean that the request has a problem.' },
  { type: 'mcq', ask: 'Why is this line risky?', code: 'Object.assign(song, req.body);',
    options: ['The sender can change any field, even the id', 'It is too slow', 'It deletes the song', 'It works only once'], answer: 0, html: false,
    why: 'Name the fields that you allow.' },
  { type: 'fill', ask: 'Read JSON, and add a route for new songs.', code: 'app.use(express.{{1}}());\napp.{{2}}("/songs", addSong);',
    blanks: ['json', 'post'] },
  { type: 'fill', ask: 'Say that a song is missing.', code: 'if (!song) {\n  res.{{1}}({{2}}).json({ message: "No such song" });\n  return;\n}',
    blanks: ['status', '404'] },
  { type: 'match', ask: 'Match each method to its job',
    pairs: { 'GET': 'read', 'POST': 'add', 'PATCH': 'change a part', 'DELETE': 'take away' } }
];
