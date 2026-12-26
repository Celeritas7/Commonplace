/* Authored quiz bank — Web Studio · MongoDB. Format: _lib/quiz/README.md
   Also filed under window.WEB_STUDIO_QUIZ; see web-html.js for why. */
window.CP_QUIZ_BANK = (window.WEB_STUDIO_QUIZ = window.WEB_STUDIO_QUIZ || {})['mongodb'] = [
  { type: 'mcq', ask: 'What does a MongoDB document look like?',
    options: ['A JavaScript object', 'A page of text', 'A row of numbers', 'A picture'], answer: 0, html: false,
    why: 'It has fields with values, and may hold lists and other objects.' },
  { type: 'mcq', ask: 'Which filter finds songs shorter than 200 seconds?',
    options: ['{ seconds: { $lt: 200 } }', '{ seconds: { $gt: 200 } }', '{ seconds < 200 }', '{ $lt: { seconds: 200 } }'], answer: 0, html: false,
    why: '<code>$lt</code> is short for less than. The field comes first.' },
  { type: 'mcq', ask: 'Why is $set needed here?', code: 'songs.updateOne({ name: "Rain" }, { $set: { seconds: 180 } });',
    options: ['Without it, MongoDB refuses the update', 'It makes the update faster', 'It sorts the songs', 'It adds a new song'], answer: 0, html: false,
    why: '<code>updateOne</code> wants to know how to change. <code>$set</code> changes the named fields and keeps the rest.' },
  { type: 'mcq', ask: 'What does deleteMany({}) do?',
    options: ['It removes every document', 'It removes nothing', 'It removes the newest one', 'It removes empty documents'], answer: 0, html: false,
    why: 'An empty filter fits everything. Try a filter with <code>find</code> first.' },
  { type: 'mcq', ask: 'A form sent the price "8" as text, and you saved it. Does { price: { $lt: 10 } } find it?',
    options: ['No, text is not compared with a number', 'Yes, always', 'Only on Mondays', 'Yes, but twice'], answer: 0, html: false,
    why: 'Turn it into a number with <code>Number(…)</code> before you save.' },
  { type: 'fill', ask: 'Get all songs as a list, by name.', code: 'const all = {{1}} songs.find({})\n  .{{2}}({ name: 1 })\n  .{{3}}();',
    blanks: ['await', 'sort', 'toArray'] },
  { type: 'fill', ask: 'Add a song, then remove it.', code: 'await songs.{{1}}({ name: "Snow" });\nawait songs.{{2}}({ name: "Snow" });',
    blanks: ['insertOne', 'deleteOne'] },
  { type: 'match', ask: 'Match each word to its partner in SQL',
    pairs: { 'collection': 'table', 'document': 'row', 'field': 'column', 'filter': 'WHERE' } }
];
