/* Your own REST API: course section 31. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * A browser page cannot be a server, so script.js holds a small stand-in for Express and a pretend program that sends requests.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="book-api">\n  <h1>Book API</h1>\n  <p>Press a request, as if another program sent it.</p>\n  <button type="button" data-send="GET /books">GET /books</button>\n  <button type="button" data-send="GET /books/2">GET /books/2</button>\n  <button type="button" data-send="GET /books/99">GET /books/99</button>\n  <button type="button" data-send="POST /books" data-json=\'{"title":"Rain","pages":90}\'>POST /books {"title":"Rain","pages":90}</button>\n  <button type="button" data-send="POST /books" data-json=\'{"pages":10}\'>POST /books {"pages":10}</button>\n  <button type="button" data-send="PATCH /books/2" data-json=\'{"pages":210}\'>PATCH /books/2 {"pages":210}</button>\n  <button type="button" data-send="DELETE /books/1">DELETE /books/1</button>\n\n  <h2>The answer</h2>\n  <p>Status: <strong id="status">none yet</strong></p>\n  <pre id="body"></pre>\n  <ul id="found"></ul>\n</main>';
  const css = '.book-api button {\n  display: block;\n  margin: 0 0 8px;\n  padding: 8px 12px;\n  border: 1px solid #5a4487;\n  border-radius: 6px;\n  background: #f4f0fb;\n  color: #33244f;\n  font-family: monospace;\n  text-align: left;\n}\n\nh2 {\n  font-size: 18px;\n}\n\n#body {\n  min-height: 24px;\n  padding: 12px;\n  border-radius: 8px;\n  background: #17202b;\n  color: #e6edf3;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n}\n\n#found {\n  padding: 0;\n  list-style: none;\n}\n\n#found li {\n  margin-bottom: 8px;\n  padding: 8px 12px;\n  border-left: 4px solid #5a4487;\n  background: #f8f6fc;\n  color: #222222;\n}';
  const js = routes => String.raw`// ---- Your server: index.js ----
const express = require("express");
const app = express();
app.use(express.json());

const books = [
  { id: 1, title: "Night Sky", pages: 120 },
  { id: 2, title: "Tea at Sea", pages: 200 }
];
let nextId = 3;

` + routes + String.raw`
app.listen(3000);

// ---- A stand-in for Express, and a program that sends requests. Leave it as it is. ----
function require(name) {
  if (name !== "express") { throw new Error("Cannot find module '" + name + "'"); }
  const make = () => {
    const steps = [], app = { listen(port, ready) { require.app.open = true; if (ready) { ready(); } } };
    const add = (method, owner, fixed) => (path, ...handlers) => {
      if (typeof path === "function") { handlers.unshift(path); path = null; }
      handlers.forEach((run) => {
        if (typeof run !== "function") { throw new Error("Give ." + (method || "use").toLowerCase() + " a function to run"); }
        steps.push({ method, path: fixed || path, run });
      });
      return owner;
    };
    const verbs = (owner, fixed) => { ["GET", "POST", "PUT", "PATCH", "DELETE"].forEach((method) => { owner[method.toLowerCase()] = add(method, owner, fixed); }); return owner; };
    app.use = add("", app);
    app.route = (path) => verbs({}, path);
    require.app = { steps };
    return verbs(app);
  };
  make.json = () => (req, res, next) => { if (req.sent) { req.body = JSON.parse(req.sent); } next(); };
  return make;
}
function match(step, path) {                  // null, or the values for the :names in the path
  if (step.path === null) { return {}; }
  const want = step.path.split("/").filter(Boolean), have = path.split("/").filter(Boolean);
  if (step.method ? want.length !== have.length : want.length > have.length) { return null; }
  const params = {};
  return want.every((part, i) => {
    if (part.startsWith(":")) { params[part.slice(1)] = decodeURIComponent(have[i]); return true; }
    return part.toLowerCase() === have[i].toLowerCase();
  }) ? params : null;
}
function send(method, path, sent) {           // one request goes in, one answer comes out
  const req = { method, path, query: {}, sent };
  let status = 200, body = null;
  const finish = (value) => {
    if (body !== null) { throw new Error("Cannot answer twice: one request gets one answer"); }
    body = status === 204 ? "" : value;
    return res;
  };
  const res = {
    status(code) { status = code; return res; },
    json: (value) => finish(value === undefined ? "" : JSON.stringify(value)),
    send: (value) => finish(value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value)),
    end: () => finish(""),
    sendStatus(code) { status = code; return finish(String(code)); }
  };
  const steps = require.app && require.app.open ? require.app.steps : [];
  let at = 0;
  const next = () => {
    while (at < steps.length) {
      const step = steps[at++], params = !step.method || step.method === method ? match(step, path) : null;
      if (params) { req.params = params; step.run(req, res, next); return; }
    }
    status = 404;
    finish("Cannot " + method + " " + path);
  };
  try { next(); }
  catch (error) { console.log("The server says: " + error.message); if (body === null) { status = 500; body = "Internal Server Error"; } }
  return { status: body === null ? "no answer" : status, body: body === null ? "(The server never answered.)" : body };
}
document.querySelectorAll("[data-send]").forEach((button) => {
  button.addEventListener("click", () => {
    const [method, path] = button.dataset.send.split(" "), answer = send(method, path, button.dataset.json);
    document.querySelector("#status").textContent = answer.status;
    document.querySelector("#body").textContent = answer.body || "(empty)";
    let data = [];
    try { data = JSON.parse(answer.body); } catch (error) { data = []; }
    document.querySelector("#found").replaceChildren(...[data].flat().filter((one) => one && typeof one === "object").map((one) => {
      const item = document.createElement("li");
      Object.keys(one).forEach((key) => {
        const value = document.createElement("span");
        value.dataset.field = key;
        value.textContent = one[key];
        item.append(key + ": ", value, "  ");
      });
      return item;
    }));
  });
});`;
  const first = 'app.get("/books", (req, res) => {\n  res.json(books);\n});\n';
  const answer = 'function findBook(req) {\n  return books.find((book) => book.id === Number(req.params.id));\n}\n\n' + first +
    '\napp.post("/books", (req, res) => {\n  if (!req.body.title) {\n    res.status(400).json({ message: "A book needs a title" });\n    return;\n  }\n  const book = { id: nextId, title: req.body.title, pages: req.body.pages };\n  nextId++;\n  books.push(book);\n  res.status(201).json(book);\n});\n' +
    '\napp.get("/books/:id", (req, res) => {\n  const book = findBook(req);\n  if (!book) {\n    res.status(404).json({ message: "No such book" });\n    return;\n  }\n  res.json(book);\n});\n' +
    '\napp.patch("/books/:id", (req, res) => {\n  const book = findBook(req);\n  if (!book) {\n    res.status(404).json({ message: "No such book" });\n    return;\n  }\n  if (req.body.title !== undefined) { book.title = req.body.title; }\n  if (req.body.pages !== undefined) { book.pages = req.body.pages; }\n  res.json(book);\n});\n' +
    '\napp.delete("/books/:id", (req, res) => {\n  const book = findBook(req);\n  if (!book) {\n    res.status(404).json({ message: "No such book" });\n    return;\n  }\n  books.splice(books.indexOf(book), 1);\n  res.status(204).end();\n});\n';

  window.WebStudioLessons.add('rest-api', {
    chapter: {
      file: 'js', track: 'server', name: 'Your own REST API', short: 'REST API', marker: 'class="book-api"', focus: 'app.get("/books"',
      label: '24 / REST API', title: 'Let other programs in, politely.',
      sampleTitle: 'Your own REST API: a book shelf',
      objective: 'Build an API with clear addresses, the right method for each job, and a status code that tells the truth.',
      sourceNote: 'Follows the topic list of course Section 31. The model answer was run with the real Express 5.3, and the methods and status codes were checked against MDN. There is no separate study book for this section, so its transcript has not been reviewed. A web page cannot be a server, so a small stand-in plays Express, and buttons play the other program. The course stores its articles in MongoDB; here an array holds the books, so that the addresses stay in view.',
      sources: [
        { label: 'MDN · HTTP request methods', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods' },
        { label: 'MDN · PATCH', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods/PATCH' },
        { label: 'MDN · 201 Created', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/201' },
        { label: 'Express · Routing', url: 'https://expressjs.com/en/guide/routing.html' }
      ],
      taskTitle: 'Give out one book.', taskText: 'In script.js, add app.get("/books/:id", (req, res) => { … }); with const book = books.find((book) => book.id === Number(req.params.id)); and res.json(book); inside. Run the preview and press GET /books/2.',
      challengeTitle: 'Finish the API.', challengeText: 'Give out one book, add one, change one and remove one, each with the status code that fits.',
      parts: [
        '<p>You have asked other people’s APIs for data. Now you make one yourself.</p>' +
        codeBlock('app.get("/books", (req, res) => {\n  res.json(books);\n});', 'index.js') +
        '<p>It looks like a route for a page. But the answer is <strong>JSON</strong>, not HTML. A person cannot admire it, but any program can use it: your website, a phone app, or somebody else’s project.</p>' +
        '<p>Thousands of programmers must understand an API without asking you. So most APIs follow the same habits. These habits are called <strong>REST</strong>.</p>' +
        principle('The address names a thing. The method says what to do with it.'),

        '<p>Two kinds of address are enough: one for all books, and one for a single book.</p>' +
        model([['GET /books', 'Give me<br>all books'], ['POST /books', 'Here is a<br>new one'], ['GET /books/2', 'Give me<br>book 2'], ['DELETE /books/2', 'Take book 2<br>away']]) +
        '<p>To change a book, there are two methods.</p>' +
        '<ul><li><code>PUT /books/2</code>: replace the whole book with what I send.</li><li><code>PATCH /books/2</code>: change only the parts I send.</li></ul>' +
        '<p>There is no <code>/deleteBook</code> and no <code>/getAllBooks</code>. The method already says it.</p>' +
        '<p>The status code tells the program how it went, before it reads a word.</p>' +
        '<ul><li><code>200</code>: here you are. <code>201</code>: made. <code>204</code>: done, and there is nothing to send.</li><li><code>400</code>: your request is wrong. <code>404</code>: there is no such book.</li></ul>',

        '<p>To give out one book, read its number from the address. Everything in an address is text, so <code>Number</code> turns it into a number.</p>' +
        codeBlock('app.get("/books/:id", (req, res) => {\n  const book = books.find((book) => book.id === Number(req.params.id));\n  if (!book) {\n    res.status(404).json({ message: "No such book" });\n    return;\n  }\n  res.json(book);\n});', 'index.js') +
        '<p>A program sends its data as JSON. Express reads it with one line near the top. Then it is in <code>req.body</code>.</p>' +
        codeBlock('app.use(express.json());\n\napp.post("/books", (req, res) => {\n  const book = { id: nextId, title: req.body.title, pages: req.body.pages };\n  nextId++;\n  books.push(book);\n  res.status(201).json(book);\n});', 'index.js', false) +
        '<p>The server chooses the id, and sends the finished book back.</p>' +
        '<p>For a change, take only the fields you know, and only if they were sent.</p>' +
        codeBlock('if (req.body.pages !== undefined) { book.pages = req.body.pages; }', 'index.js', false) +
        '<p>Several methods for one address can be chained. This saves writing the address again.</p>' +
        codeBlock('app.route("/books/:id")\n  .get(showBook)\n  .patch(changeBook)\n  .delete(removeBook);', 'index.js', false),

        '<p>This lesson has its own page. Your API is at the top of <code>script.js</code>. Each button sends one request, as another program would.</p>' +
        task('Give out one book.', 'Below the first route, add <code>app.get("/books/:id", (req, res) => { … });</code>. Inside, find the book as in part 3, and answer with <code>res.json(book)</code>. Run the preview and press <strong>GET /books/2</strong>.') +
        '<p>With a real server, a button in a page is not needed. A program such as Postman, or this line in a terminal, sends any request:</p>' +
        codeBlock('curl -X POST http://localhost:3000/books -H "Content-Type: application/json" -d \'{"title":"Rain","pages":90}\'', 'terminal', false) +
        '<p>With a database, the addresses stay the same. Only the inside changes: <code>await Book.find()</code>, <code>Book.create</code>, <code>Book.findById</code>, <code>Book.deleteOne</code>.</p>',

        '<p>Book 2 is <code>{ id: 2, title: "Tea at Sea", pages: 200 }</code>. The server handles PUT like this:</p>' +
        codeBlock('app.put("/books/:id", (req, res) => {\n  const at = books.findIndex((book) => book.id === Number(req.params.id));\n  books[at] = { id: books[at].id, title: req.body.title, pages: req.body.pages };\n  res.json(books[at]);\n});', 'index.js', false) + '<p>A program sends <code>PUT /books/2</code> with <code>{ "pages": 210 }</code>.</p><p><strong>What is the title now?</strong></p>',

        '<h3>Always 200</h3><p>An answer such as <code>{ "error": "not found" }</code> with status 200 is a trap. The program believes that all went well. Send 404.</p>' +
        '<h3>req.body is undefined</h3><p>The line <code>express.json()</code> is missing or comes too late, or the program did not say that it sends JSON. It says so with the header <code>Content-Type: application/json</code>.</p>' +
        '<h3>"2" is not 2</h3><p><code>book.id === req.params.id</code> is never true here, because one side is text.</p>' +
        '<h3>Taking everything</h3>' + codeBlock('Object.assign(book, req.body);', 'index.js', false) +
        '<p>This is short, but the sender may now change any field, even <code>id</code>. Name the fields that you allow.</p>' +
        '<h3>An open door</h3><p>Everyone who can reach this API may delete every book. Before it goes online, it needs to know who is asking. That is the next chapter.</p>',

        '<p>Finish the shelf.</p>' +
        task('Finish the API', '<code>GET /books/:id</code> sends one book, or 404. <code>POST /books</code> adds a book with the next id and answers 201, or 400 when the title is missing. <code>PATCH /books/:id</code> changes only the fields that were sent. <code>DELETE /books/:id</code> removes the book and answers 204.', 'challenge') +
        hint('Give me a hint', '<p>Three routes must find a book first, so put that in a function <code>findBook(req)</code>. To remove it: <code>books.splice(books.indexOf(book), 1)</code>. A 204 has no content: <code>res.status(204).end()</code>.</p>') +
        hint('Show one possible answer', codeBlock(answer.trim(), 'script.js', false)) +
        '<p>This code also works with the real Express. There, a program may send no data at all. Then <code>req.body</code> is <code>undefined</code>, and a careful server checks that first.</p>',

        '<ul><li>An API answers with JSON, for programs.</li><li>The address names the thing: <code>/books</code> or <code>/books/2</code>. The method names the job.</li><li>PUT replaces everything. PATCH changes a part.</li><li><code>express.json()</code> fills <code>req.body</code>.</li><li>Tell the truth with the status: 200, 201, 204, 400, 404.</li></ul>' +
        principle('Someone who knows one good API should be able to guess yours.') +
        '<p>Next: how a server finds out who is asking, and how it keeps passwords safe.</p>'
      ],
      prediction: { options: ['It is missing', 'Tea at Sea', 'The server sends 404'], answer: 0, correct: 'Yes. PUT replaces the whole book, and no title was sent. For a small change, use PATCH.', wrong: 'Look at the new object: where does its title come from?' },
      quiz: [
        { q: 'Which request removes book 5?', a: ['GET /deleteBook/5', 'DELETE /books/5', 'POST /books/5/delete'], correct: 1, why: 'The address names the thing, and the method names the job.' },
        { q: 'You want to change only the number of pages. Which method fits?', a: ['PATCH', 'PUT', 'GET'], correct: 0, why: 'PUT would replace the whole book.' },
        { q: 'A new book was made. Which status fits best?', a: ['200', '404', '201'], correct: 2, why: '201 means Created. Send the new book along with it.' },
        { q: 'What does express.json() do?', a: ['It turns every answer into JSON', 'It reads JSON from the request into req.body', 'It saves a file'], correct: 1, why: 'Answers are the work of res.json.' },
        { q: 'A program asks for a book that is not there. What is a good answer?', a: ['Status 200 with an empty text', 'No answer', 'Status 404 with a short message'], correct: 2, why: 'The program can see at once that it failed, and a person can read why.' }
      ]
    },

    drills: {
      match: { ask: 'Which method fits?', choices: ['POST', 'PUT', 'PATCH'],
        rows: [{ term: 'Correct one word of a note', answer: 2 }, { term: 'Add a new note', answer: 0 }, { term: 'Replace a note completely', answer: 1 }],
        why: 'POST adds, PUT replaces, and PATCH changes a part.' },
      drills: [
        { name: 'one-thing-by-id', title: 'One thing by its id',
          concept: 'Find it, or say <b>404</b>.',
          d1: { kind: 'Fill the blank', ask: 'Send one song as JSON.', code: 'app.get("/songs/:id", (req, res) => {\n  const song = songs.{{1}}((song) => song.id === {{2}}(req.params.id));\n  if (!song) { res.status({{3}}).json({ message: "No such song" }); return; }\n  res.json(song);\n});',
            blanks: [{ a: 'find', lures: ['push'] }, { a: 'Number', lures: ['String'] }, { a: '404', lures: ['200'] }],
            why: 'The id in the address is text. The id in the list is a number.' },
          d2: { kind: 'Spot the bug', ask: 'Song 3 is on the list, but the answer is always 404. Why?', code: 'const song = songs.find((song) => song.id === req.params.id);',
            options: ['find works only once.', '3 and "3" are not equal with ===.', 'id must be a capital word.'], answer: 1,
            why: 'Use <code>Number(req.params.id)</code>.' } },
        { name: 'add-and-say-so', title: 'Add, and say so',
          concept: 'Read the body, store it, answer <b>201</b>.',
          d1: { kind: 'Fill the blank', ask: 'Add a song that another program sends.', code: 'app.use(express.{{1}}());\n\napp.{{2}}("/songs", (req, res) => {\n  const song = { id: nextId++, title: req.body.title };\n  songs.push(song);\n  res.status({{3}}).json(song);\n});',
            blanks: [{ a: 'json', lures: ['static'] }, { a: 'post', lures: ['patch'] }, { a: '201', lures: ['404'] }],
            why: '201 says that something was made. The answer holds its new id.' },
          d2: { kind: 'Spot the bug', ask: 'A program sends a song without a title, and it is stored. What is missing?', code: 'app.post("/songs", (req, res) => {\n  songs.push({ id: nextId++, title: req.body.title });\n  res.status(201).end();\n});',
            options: ['A longer list.', 'The word await.', 'A check, with status 400.'], answer: 2,
            why: 'Test <code>req.body.title</code> first. 400 says that the request itself is wrong.' } },
        { name: 'change-a-part', title: 'Change a part',
          concept: 'PATCH touches only the fields that were <b>sent</b>.',
          d1: { kind: 'Fill the blank', ask: 'Change the price of a tea, if a price was sent.', code: 'app.{{1}}("/teas/:id", (req, res) => {\n  const tea = findTea(req);\n  if (req.body.price {{2}} undefined) { tea.price = req.{{3}}.price; }\n  res.json(tea);\n});',
            blanks: [{ a: 'patch', lures: ['get'] }, { a: '!==', lures: ['==='] }, { a: 'body', lures: ['params'] }],
            why: 'With <code>if (req.body.price)</code>, a price of 0 would be ignored.' },
          d2: { kind: 'Spot the bug', ask: 'Someone changed the id of a tea from outside. How was that possible?', code: 'app.patch("/teas/:id", (req, res) => {\n  const tea = findTea(req);\n  Object.assign(tea, req.body);\n  res.json(tea);\n});',
            options: ['It copies every field that was sent.', 'patch always changes ids.', 'findTea found nothing.'], answer: 0,
            why: 'Name the fields you allow, such as <code>name</code> and <code>price</code>.' } }
      ]
    },

    exercise: {
      id: 'rest-book-api', title: 'Finish the API',
      goal: 'In script.js, let GET /books/:id send one book or 404. Let POST /books add a book with the next id and status 201, or 400 without a title. Let PATCH /books/:id change only what was sent. Let DELETE /books/:id remove a book with status 204.',
      hints: [
        'Finding: books.find((book) => book.id === Number(req.params.id)). If there is none, res.status(404).json({ message: "No such book" }); and return;',
        'Adding: test req.body.title first. Then push { id: nextId, title: req.body.title, pages: req.body.pages }, add 1 to nextId, and answer res.status(201).json(book);',
        'Changing: if (req.body.pages !== undefined) { book.pages = req.body.pages; } and the same for title. Removing: books.splice(books.indexOf(book), 1); then res.status(204).end();'
      ],
      starter: { html: html, css: css, js: js(first + '\n// 1. GET /books/:id sends one book, or 404.\n// 2. POST /books adds a book: 201, or 400 without a title.\n// 3. PATCH /books/:id changes only what was sent.\n// 4. DELETE /books/:id removes a book: 204.\n') },
      solution: { html: html, css: css, js: js(answer) },
      checks: [
        { id: 'one', sel: '.book-api #found [data-field="title"]', op: 'text', run: [['click', '[data-send="GET /books/2"]']], eq: 'Tea at Sea', expect: 'Tea at Sea', label: 'GET /books/2 sends that book', why: 'Use Number(req.params.id) to find it, and res.json(book) to send it.' },
        { id: 'missing', sel: '.book-api #status', op: 'text', run: [['click', '[data-send="GET /books/99"]']], eq: '404', expect: '404', label: 'GET /books/99 has status 404', why: 'When find gives undefined, send res.status(404).json(…) and return.' },
        { id: 'refused', sel: '.book-api #status', op: 'text', run: [['click', '[data-json=\'{"pages":10}\']']], eq: '400', expect: '400', label: 'A book without a title is refused', why: 'Test req.body.title before you add anything, and answer 400.' },
        { id: 'made', sel: '.book-api #status', op: 'text', run: [['click', '[data-json*="Rain"]']], eq: '201', expect: '201', label: 'A new book has status 201', why: 'Put status(201) before json.' },
        { id: 'number', sel: '.book-api #found [data-field="id"]', op: 'text', eq: '3', expect: '3', label: 'The new book gets the next id', why: 'Use nextId for the book, add 1 to it, and send the book back.' },
        { id: 'pages', sel: '.book-api #found [data-field="pages"]', op: 'text', run: [['click', '[data-send="PATCH /books/2"]']], eq: '210', expect: '210', label: 'PATCH changes the pages', why: 'Set book.pages from req.body.pages, and send the book back.' },
        { id: 'kept', sel: '.book-api #found [data-field="title"]', op: 'text', eq: 'Tea at Sea', expect: 'Tea at Sea', label: 'PATCH keeps the title', why: 'Change a field only if it was sent: test for !== undefined.' },
        { id: 'removed', sel: '.book-api #status', op: 'text', run: [['click', '[data-send="DELETE /books/1"]']], eq: '204', expect: '204', label: 'DELETE has status 204', why: 'After removing the book, use res.status(204).end().' },
        { id: 'left', sel: '.book-api #found li', op: 'count', run: [['click', '[data-send="GET /books"]']], n: 2, expect: '2 found', label: 'Only that book is gone', why: 'Remove one book: books.splice(books.indexOf(book), 1).' }
      ],
      visualReview: 'Run the preview and press every button, then GET /books. Does each status tell the truth about what happened?'
    }
  });
})();
