/* Authored quiz bank — Web Studio · APIs. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['apis'] = [
  { type: 'mcq', ask: 'What is an API?',
    options: ['The way one program asks another', 'A kind of font', 'A web page for people', 'A password'], answer: 0, html: false,
    why: 'It says which questions are allowed and what the answers look like.' },
  { type: 'mcq', ask: 'Which one is correct JSON?',
    options: ['{ "tea": "mint" }', "{ tea: 'mint' }", '{ "tea" = "mint" }', '( "tea": "mint" )'], answer: 0, html: false,
    why: 'Names and texts have double quotes, and a colon stands between them.' },
  { type: 'mcq', ask: 'The service answers 404. What is response.ok?',
    options: ['false', 'true', '404', 'undefined'], answer: 0, html: false,
    why: 'It is true only for status codes from 200 to 299. <code>fetch</code> itself does not fail.' },
  { type: 'mcq', ask: 'There is no internet. Where does your program end up?', code: 'try { await fetch(address); }\ncatch (error) { showProblem(); }',
    options: ['In catch', 'After the try, as usual', 'In response.ok', 'Back at the start'], answer: 0, html: false,
    why: 'With no answer at all, <code>fetch</code> throws an error, and <code>catch</code> takes over.' },
  { type: 'mcq', ask: 'Why not write a secret key in script.js?',
    options: ['Every visitor can read that file', 'It makes the file too long', 'JavaScript cannot hold keys', 'The key would change'], answer: 0, html: false,
    why: 'Let your server ask the service, and keep the key there.' },
  { type: 'fill', ask: 'Ask for a list and turn the answer into data.', code: '{{1}} function load() {\n  const response = {{2}} fetch("/teas");\n  return await response.{{3}}();\n}',
    blanks: ['async', 'await', 'json'] },
  { type: 'fill', ask: 'Put a typed word safely into the query.', code: 'const address = "/find{{1}}word=" + {{2}}(word);',
    blanks: ['?', 'encodeURIComponent'] },
  { type: 'match', ask: 'Match each word to its meaning',
    pairs: { 'JSON': 'data written as text', 'query': 'details after a question mark', 'API key': 'shows who is asking', 'promise': 'an answer that comes later' } }
];
