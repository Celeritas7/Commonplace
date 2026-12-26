/* Authored quiz bank — Web Studio · Node.js. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['node'] = [
  { type: 'mcq', ask: 'What is Node.js?',
    options: ['A program that runs JavaScript outside the browser', 'A new language', 'A web browser', 'A CSS library'], answer: 0, html: false,
    why: 'The language stays the same. Node adds things such as files and servers.' },
  { type: 'mcq', ask: 'How do you run the file app.js?',
    options: ['node app.js', 'npm app.js', 'run app.js', 'open app.js'], answer: 0, html: false,
    why: 'Type the name of the program, then the file. <code>npm</code> looks after packages.' },
  { type: 'mcq', ask: 'What is printed first?', code: 'fs.readFile("a.txt", "utf8", () => {\n  console.log("file");\n});\nconsole.log("end");',
    options: ['end', 'file', 'Both at once', 'Nothing'], answer: 0, html: false,
    why: 'Reading takes time. Node carries on and calls the callback later.' },
  { type: 'mcq', ask: 'Which file lists the packages a project needs?',
    options: ['package.json', 'node_modules', 'index.js', '.gitignore'], answer: 0, html: false,
    why: '<code>npm install</code> reads it and fetches them all.' },
  { type: 'mcq', ask: 'readFile could not find the file. What does the callback get?', code: '(err, text) => { }',
    options: ['An error, and no text', 'null, and an empty text', 'Only an empty text', 'It is never called'], answer: 0, html: false,
    why: 'The first value is the error. That is why you check <code>err</code> before you use <code>text</code>.' },
  { type: 'fill', ask: 'Bring in the file system module the older way and the newer way.', code: 'const fs = {{1}}("fs");\n\n{{2}} fs from "fs";',
    blanks: ['require', 'import'] },
  { type: 'fill', ask: 'Save a line in a file, and answer if it fails.', code: 'fs.{{1}}("day.txt", "Sunny", ({{2}}) => {\n  if (err) { console.log("Not saved"); }\n});',
    blanks: ['writeFile', 'err'] },
  { type: 'match', ask: 'Match each word to its meaning',
    pairs: { 'module': 'a file of code you ask for by name', 'npm': 'fetches packages', 'fs': 'works with files', 'callback': 'a function that is called later' } }
];
