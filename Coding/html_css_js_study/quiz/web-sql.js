/* Authored quiz bank — Web Studio · SQL. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['sql'] = [
  { type: 'mcq', ask: 'Why does a website need a database?',
    options: ['Data in a variable is lost when the server restarts', 'JavaScript cannot count', 'Pages load without a server then', 'It draws the tables on the page'], answer: 0, html: false,
    why: 'A database keeps the data on disk, and finds it again quickly.' },
  { type: 'mcq', ask: 'What is special about a primary key?',
    options: ['No two rows have the same one', 'It is always a name', 'It is the first word of a command', 'It is secret'], answer: 0, html: false,
    why: 'It tells rows apart, so you can change or delete exactly one.' },
  { type: 'mcq', ask: 'How many rows does this change?', code: 'UPDATE books SET price = 5;',
    options: ['All of them', 'One', 'None', 'Five'], answer: 0, html: false,
    why: 'Without <code>WHERE</code>, a command is for every row.' },
  { type: 'mcq', ask: 'Which test finds books without a price?',
    options: ['price IS NULL', 'price = NULL', "price = ''", 'price = 0'], answer: 0, html: false,
    why: '<code>NULL</code> means nothing is known, and it is never equal to anything. A price of 0 is a price.' },
  { type: 'mcq', ask: 'What is SQL injection?',
    options: ['A visitor’s text runs as part of your command', 'A fast way to add rows', 'A broken disk', 'A second database'], answer: 0, html: false,
    why: 'Send values apart from the command, and it cannot happen.' },
  { type: 'fill', ask: 'Add a book.', code: "{{1}} INTO books (id, title)\n{{2}} (8, 'The Owl');",
    blanks: ['INSERT', 'VALUES'] },
  { type: 'fill', ask: 'Show each loan with the title of its book.', code: 'SELECT loans.reader, books.title\nFROM loans\n{{1}} books {{2}} loans.book_id = books.id;',
    blanks: ['JOIN', 'ON'] },
  { type: 'match', ask: 'Match each command to its job',
    pairs: { 'INSERT': 'adds a row', 'SELECT': 'reads rows', 'UPDATE': 'changes rows', 'DELETE': 'removes rows' } }
];
