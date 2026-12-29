/* Authored quiz bank — Web Studio · Going online. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['deploying'] = [
  { type: 'mcq', ask: 'What does it mean to deploy an app?',
    options: ['Put it on a computer that is always on and that everyone can reach', 'Delete the old version', 'Draw its design', 'Test it at home'], answer: 0, html: false,
    why: 'That computer belongs to your host.' },
  { type: 'mcq', ask: 'On your computer PORT is not set. What is port?', code: 'const port = process.env.PORT || 3000;',
    options: ['3000', 'undefined', 'PORT', '0'], answer: 0, html: false,
    why: 'The left side is <code>undefined</code>, so the value after <code>||</code> is used.' },
  { type: 'mcq', ask: 'The log on the host says ECONNREFUSED 127.0.0.1:27017. What is likely?',
    options: ['The program still uses the local database address', 'The visitor has no internet', 'The CSS is missing', 'The port is too long'], answer: 0, html: false,
    why: '127.0.0.1 is the machine itself. There is no database on the host.' },
  { type: 'mcq', ask: 'You list .env in .gitignore, but it is already in old commits. What now?',
    options: ['Make new passwords', 'Nothing, it is gone', 'Rename .env', 'Commit once more'], answer: 0, html: false,
    why: 'Old commits keep the file. Anyone who has them can read it.' },
  { type: 'mcq', ask: 'Why is node_modules not in the repository?',
    options: ['npm install makes it again from package.json', 'It holds your passwords', 'Git cannot store folders', 'The host has no disk'], answer: 0, html: false,
    why: 'It is large, and the list of packages is enough.' },
  { type: 'fill', ask: 'Take the database address from the settings.', code: 'mongoose.connect({{1}}.{{2}}.DATABASE_URL);',
    blanks: ['process', 'env'] },
  { type: 'fill', ask: 'Let the host start app.js.', code: '"{{1}}": {\n  "{{2}}": "node app.js"\n}',
    blanks: ['scripts', 'start'] },
  { type: 'match', ask: 'Match each file to what it holds',
    pairs: { 'package.json': 'the packages and scripts', '.env': 'secrets on your own computer', '.gitignore': 'names Git should skip', 'the logs': 'what the program printed' } }
];
