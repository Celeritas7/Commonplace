/* Express, a web server: course section 19. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * A browser page cannot be a server, so script.js holds a small stand-in for Express with an invented tea shop.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="tea-server">\n  <h1>Practice server</h1>\n  <p>Press a request, as if a browser sent it.</p>\n  <button type="button" data-send="GET /">GET /</button>\n  <button type="button" data-send="GET /teas/mint">GET /teas/mint</button>\n  <button type="button" data-send="GET /teas/coffee">GET /teas/coffee</button>\n  <button type="button" data-send="POST /order" data-form="tea=mint">POST /order (tea=mint)</button>\n  <button type="button" data-send="POST /order" data-form="tea=black">POST /order (tea=black)</button>\n\n  <h2>The answer</h2>\n  <p>Status: <strong id="status">none yet</strong></p>\n  <pre id="body"></pre>\n</main>';
  const css = '.tea-server button {\n  margin: 0 6px 8px 0;\n  padding: 8px 12px;\n  border: 1px solid #7a5230;\n  border-radius: 6px;\n  background: #fbf3ea;\n  color: #4a2f18;\n  font-family: monospace;\n}\n\nh2 {\n  font-size: 18px;\n}\n\n#body {\n  min-height: 24px;\n  padding: 12px;\n  border-radius: 8px;\n  background: #17202b;\n  color: #e6edf3;\n  white-space: pre-wrap;\n}';
  const js = routes => String.raw`// ---- Your server: index.js ----
const express = require("express");
const app = express();
const teas = { mint: 3, black: 2 };

` + routes + String.raw`
app.listen(3000, () => {
  console.log("Listening on port 3000");
});

// ---- A stand-in for Express, so this runs in a page. Leave it as it is. ----
function require(name) {
  if (name !== "express") { throw new Error("Cannot find module '" + name + "'"); }
  const make = () => {
    const steps = [];
    const add = (method) => (path, ...handlers) => {
      if (typeof path === "function") { handlers.unshift(path); path = null; }
      handlers.forEach((run) => {
        if (typeof run !== "function") { throw new Error("Give app." + (method || "use").toLowerCase() + " a function to run"); }
        steps.push({ method, path, run });
      });
    };
    require.app = { steps };
    return { get: add("GET"), post: add("POST"), put: add("PUT"), patch: add("PATCH"), delete: add("DELETE"), use: add(""),
      listen(port, ready) { require.app.open = true; if (ready) { ready(); } } };
  };
  make.urlencoded = () => (req, res, next) => { req.body = Object.fromEntries(new URLSearchParams(req.form)); next(); };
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
function send(method, url, form) {            // one request goes in, one answer comes out
  const [path, query] = url.split("?");
  const req = { method, url, path, query: Object.fromEntries(new URLSearchParams(query)), form };
  let status = 200, body = null;
  const finish = (value) => {
    if (body !== null) { throw new Error("Cannot answer twice: one request gets one answer"); }
    body = typeof value === "object" ? JSON.stringify(value) : String(value);
    return res;
  };
  const res = { status(code) { status = code; return res; }, send: finish, json: (value) => finish(JSON.stringify(value)) };
  const steps = require.app && require.app.open ? require.app.steps : [];
  let at = 0;
  const next = () => {
    while (at < steps.length) {
      const step = steps[at++];
      const params = !step.method || step.method === method ? match(step, path) : null;
      if (params) { req.params = params; step.run(req, res, next); return; }
    }
    status = 404;
    finish("Cannot " + method + " " + path);
  };
  try { next(); } catch (error) { status = 500; body = String(error); }
  document.querySelector("#status").textContent = body === null ? "waiting" : status;
  document.querySelector("#body").textContent = body === null ? "(The server never answered.)" : body;
}
document.querySelectorAll("[data-send]").forEach((button) => {
  button.addEventListener("click", () => {
    const [method, url] = button.dataset.send.split(" ");
    send(method, url, button.dataset.form || "");
  });
});`;

  window.WebStudioLessons.add('express', {
    chapter: {
      file: 'js', track: 'server', name: 'Express', short: 'Express', marker: 'class="tea-server"', focus: 'app.get("/"',
      label: '16 / EXPRESS', title: 'Answer when someone knocks.',
      sampleTitle: 'Practice server: a tea shop',
      objective: 'Build a small web server that answers different addresses, reads a form, and says clearly when something is missing.',
      sourceNote: 'Follows the topic list of course Section 19. The code was run with the real Express 5.3, and the methods and status codes were checked against MDN. There is no separate study book for this section, so its transcript has not been reviewed. A web page cannot be a server. In the practice, a small stand-in plays the part of Express, and the buttons play the part of the browser. The course uses a package called body-parser for forms; Express now has that built in.',
      sources: [
        { label: 'Express · Routing', url: 'https://expressjs.com/en/guide/routing.html' },
        { label: 'Express · Using middleware', url: 'https://expressjs.com/en/guide/using-middleware.html' },
        { label: 'MDN · HTTP request methods', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods' },
        { label: 'MDN · HTTP status codes', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status' }
      ],
      taskTitle: 'Add an address.', taskText: 'In script.js, copy the app.get("/") lines. Change the copy to answer "/teas/mint" with "Mint is fresh today". Run the preview and press GET /teas/mint.',
      challengeTitle: 'Open the tea shop.', challengeText: 'Answer any tea by its name, say 404 for one you do not have, and take an order from a form.',
      parts: [
        '<p>When you open a website, your browser sends a message: please give me this page. Somewhere, a program is waiting for that message. It is a <strong>server</strong>.</p>' +
        codeBlock('const express = require("express");\nconst app = express();\n\napp.get("/", (req, res) => {\n  res.send("Welcome to the tea shop");\n});\n\napp.listen(3000);', 'index.js') +
        '<p>That is a whole server. <strong>Express</strong> is a package for Node that keeps it this short.</p>' +
        principle('A server waits, gets a request, and sends one answer. Then it waits again.') +
        '<p>A web page cannot be a server. Here a small stand-in plays Express, and buttons play the visitor’s browser.</p>',

        '<p>Every visit is a pair: a <strong>request</strong> and a <strong>response</strong>.</p>' +
        model([['req', 'The request:<br>what they ask for'], ['your function', 'Decides<br>what to say'], ['res', 'The response:<br>what you send back']]) +
        '<p>A request has a <strong>method</strong> and a <strong>path</strong>.</p>' +
        '<ul><li><code>GET /teas</code>: please show me. A browser sends GET when you open an address.</li><li><code>POST /order</code>: here is something for you. A form often sends POST.</li></ul>' +
        '<p>The response has a <strong>status code</strong>, a number that says how it went.</p>' +
        '<ul><li><code>200</code>: fine. <code>201</code>: fine, and something new was made.</li><li><code>404</code>: there is nothing here.</li><li><code>500</code>: the server itself made a mistake.</li></ul>' +
        '<p>A method and a path with a function is called a <strong>route</strong>.</p>',

        '<p>Not every address can be written in advance. A colon marks a piece that may change.</p>' +
        codeBlock('app.get("/teas/:name", (req, res) => {\n  res.send("You asked for " + req.params.name);\n});', 'index.js') +
        '<p>For <code>/teas/mint</code>, <code>req.params.name</code> is <code>"mint"</code>.</p>' +
        '<p>To send another status, put it before the answer.</p>' +
        codeBlock('res.status(404).send("No such tea");', 'index.js', false) +
        '<p>A form sends its values in the <strong>body</strong> of the request. Express reads the body only if you ask for it, once, near the top.</p>' +
        codeBlock('app.use(express.urlencoded({ extended: true }));\n\napp.post("/order", (req, res) => {\n  res.status(201).send("Ordered: " + req.body.tea);\n});', 'index.js', false) +
        '<p>The name <code>tea</code> comes from the form: <code>&lt;input name="tea"&gt;</code>.</p>' +
        '<p><code>app.use</code> adds a step that every request passes through on its way to a route. Such a step is called <strong>middleware</strong>. The steps run from top to bottom.</p>',

        '<p>This lesson has its own page. Your server is at the top of <code>script.js</code>. Each button sends one request.</p>' +
        task('Add an address.', 'Copy the <code>app.get("/", …)</code> lines. In the copy, use the path <code>"/teas/mint"</code> and send <code>"Mint is fresh today"</code>. Run the preview and press <strong>GET /teas/mint</strong>.') +
        '<p>Before you add it, press the button once. Express answers 404 by itself when no route fits.</p>' +
        '<p>On your own computer:</p>' +
        codeBlock('npm init -y\nnpm install express\nnode index.js', 'terminal', false) +
        '<p>Then open <code>http://localhost:3000</code>. <strong>localhost</strong> means this computer, and 3000 is the <strong>port</strong>, like a door number. Press Ctrl and C to stop.</p>' +
        '<p>After a change you must start the server again. <code>node --watch index.js</code> does that for you. The course uses a package called nodemon for the same job.</p>',

        '<p>Two routes fit the same request.</p>' +
        codeBlock('app.get("/teas/:name", (req, res) => {\n  res.send("One tea");\n});\n\napp.get("/teas/new", (req, res) => {\n  res.send("New teas");\n});', 'index.js', false) + '<p><strong>What does GET /teas/new answer?</strong></p>',

        '<h3>No answer at all</h3>' + codeBlock('app.get("/slow", (req, res) => {\n  console.log("Someone is here");\n});', 'index.js', false) +
        '<p>The browser waits and waits. Every route must send something.</p>' +
        '<h3>Two answers</h3><p>One request gets one answer. After sending inside an <code>if</code>, write <code>return</code>.</p>' +
        '<h3>req.body is undefined</h3><p>The line <code>app.use(express.urlencoded(…))</code> is missing, or it comes after the route.</p>' +
        '<h3>Port already in use</h3><p><code>EADDRINUSE</code> means another program has that door, often your own server in another terminal. Stop that one first.</p>' +
        '<h3>Trusting what arrives</h3><p>Anyone can send anything to your server, not only your form. Check values here, even if the page checks them too. And <code>res.send</code> sends HTML, so never put a visitor’s text into it without escaping it. The chapter on EJS shows how.</p>',

        '<p>Open the shop.</p>' +
        task('Open the tea shop', 'For <code>GET /teas/:name</code>, answer such as <code>mint costs 3 euros</code>, with the price from <code>teas</code>. For a tea that is not there, send the status 404 and <code>No such tea</code>. For <code>POST /order</code>, send the status 201 and <code>Ordered: mint</code>, with the tea from the form.', 'challenge') +
        hint('Give me a hint', '<p><code>teas[req.params.name]</code> is the price, or <code>undefined</code> if there is no such tea. Test that first, answer, and <code>return</code>.</p>') +
        hint('Show one possible answer', codeBlock('app.use(express.urlencoded({ extended: true }));\n\napp.get("/teas/:name", (req, res) => {\n  const price = teas[req.params.name];\n  if (price === undefined) {\n    res.status(404).send("No such tea");\n    return;\n  }\n  res.send(req.params.name + " costs " + price + " euros");\n});\n\napp.post("/order", (req, res) => {\n  res.status(201).send("Ordered: " + req.body.tea);\n});', 'script.js', false)) +
        '<p>This code also works with the real Express. A real shop would first check that <code>req.body.tea</code> is one of its teas.</p>',

        '<ul><li>A server gets a request and sends one response.</li><li>A route is a method, a path and a function: <code>app.get("/", …)</code>.</li><li><code>req.params</code> holds pieces of the path. <code>req.body</code> holds a form, after <code>express.urlencoded</code>.</li><li><code>res.status(404).send(…)</code> says clearly that something is missing.</li><li>Routes are tried from top to bottom.</li></ul>' +
        principle('Method, path, function. When a request goes wrong, check those three in that order.') +
        '<p>Next, your program will do the asking: it will send requests to other people’s servers.</p>'
      ],
      prediction: { options: ['One tea', 'New teas', 'Both'], answer: 0, correct: 'Yes. :name fits any word, also “new”, and it comes first. Put the exact path above it.', wrong: 'Express tries the routes from top to bottom. Does the first one fit?' },
      quiz: [
        { q: 'Which method does a browser use when you open an address?', a: ['POST', 'GET', 'SEND'], correct: 1, why: 'GET asks for something. POST hands something over.' },
        { q: 'The route is "/books/:id". What is req.params.id for /books/42?', a: ['":id"', 'undefined', '"42"'], correct: 2, why: 'The name after the colon holds that piece of the path, as text.' },
        { q: 'What does the status code 404 mean?', a: ['Nothing was found here', 'All is well', 'The server crashed'], correct: 0, why: '200 is fine, and 500 is a mistake in the server.' },
        { q: 'A route only logs a line and sends nothing. What does the visitor see?', a: ['An empty page at once', 'The browser keeps waiting', 'Status 404'], correct: 1, why: 'The server took the request but never answered it.' },
        { q: 'What is express.urlencoded for?', a: ['It makes the address shorter', 'It hides the password', 'It reads the values a form sent'], correct: 2, why: 'It fills req.body, so your route can use the values.' }
      ]
    },

    drills: {
      match: { ask: 'Which status code fits?', choices: ['200', '404', '500'],
        rows: [{ term: 'Here is the page you asked for', answer: 0 }, { term: 'We have no page with that name', answer: 1 }, { term: 'Our own code broke', answer: 2 }],
        why: 'Numbers from 200 mean it worked, from 400 that the request has a problem, and from 500 that the server has one.' },
      drills: [
        { name: 'write-a-route', title: 'Write a route',
          concept: 'A route is a <b>method</b>, a <b>path</b> and a <b>function</b>.',
          d1: { kind: 'Fill the blank', ask: 'Answer when someone opens /about.', code: 'app.{{1}}("{{2}}", (req, res) => {\n  {{3}}.send("We sell tea");\n});',
            blanks: [{ a: 'get', lures: ['listen'] }, { a: '/about', lures: ['about.html'] }, { a: 'res', lures: ['req'] }],
            why: '<code>req</code> is what came in. <code>res</code> is what goes out.' },
          d2: { kind: 'Spot the bug', ask: 'The form sends POST /order, but the answer is 404. Why?', code: 'app.get("/order", (req, res) => {\n  res.send("Thank you");\n});',
            options: ['The path needs a colon.', 'The route is for GET, not POST.', 'Thank you is too short.'], answer: 1,
            why: 'The method must fit too: <code>app.post("/order", …)</code>.' } },
        { name: 'pieces-of-the-request', title: 'Read the request',
          concept: 'From the path: <code>req.params</code>. From a form: <code>req.body</code>.',
          d1: { kind: 'Fill the blank', ask: 'Greet a person by the name in the address, such as /hello/Mina.', code: 'app.get("/hello/{{1}}", (req, res) => {\n  res.send("Hello " + req.{{2}}.name);\n});',
            blanks: [{ a: ':name', lures: ['name'] }, { a: 'params', lures: ['body'] }],
            why: 'Without the colon, the route would fit only the exact address /hello/name.' },
          d2: { kind: 'Spot the bug', ask: 'This stops with “Cannot read properties of undefined”. Why?', code: 'app.post("/order", (req, res) => {\n  res.send(req.body.tea);\n});\n\napp.use(express.urlencoded({ extended: true }));',
            options: ['tea is not a real name.', 'post cannot send text.', 'The form is read only after this route.'], answer: 2,
            why: 'Steps run from top to bottom. Move <code>app.use</code> above the route.' } },
        { name: 'answer-once', title: 'Answer once',
          concept: 'Send <b>one</b> response, then stop.',
          d1: { kind: 'Fill the blank', ask: 'Say that a book is missing, and stop there.', code: 'if (!book) {\n  res.{{1}}({{2}}).send("No such book");\n  {{3}};\n}\nres.send(book.title);',
            blanks: [{ a: 'status', lures: ['code'] }, { a: '404', lures: ['200'] }, { a: 'return', lures: ['next'] }],
            why: 'Without <code>return</code>, the last line would try to answer a second time.' },
          d2: { kind: 'Spot the bug', ask: 'The page never finishes loading. Why?', code: 'app.get("/news", (req, res) => {\n  const text = "No news today";\n});',
            options: ['Nothing is sent back.', 'The text is too long.', 'news must be a number.'], answer: 0,
            why: 'Add <code>res.send(text);</code>.' } }
      ]
    },

    exercise: {
      id: 'express-tea-shop', title: 'Open the tea shop',
      goal: 'In script.js, answer GET /teas/:name with its price, such as mint costs 3 euros. For a tea you do not have, send status 404 and No such tea. Answer POST /order with status 201 and Ordered: mint, using the tea from the form.',
      hints: [
        'Write app.get("/teas/:name", (req, res) => { … }); and look up teas[req.params.name].',
        'If the price is undefined, use res.status(404).send("No such tea"); and then return;',
        'For the form, first add app.use(express.urlencoded({ extended: true })); above the routes. Then app.post("/order", …) can use req.body.tea.'
      ],
      starter: { html: html, css: css, js: js('app.get("/", (req, res) => {\n  res.send("Welcome to the tea shop");\n});\n\n// 1. GET /teas/:name gives the price, or 404.\n// 2. POST /order takes an order from a form.\n') },
      solution: { html: html, css: css, js: js('app.use(express.urlencoded({ extended: true }));\n\napp.get("/", (req, res) => {\n  res.send("Welcome to the tea shop");\n});\n\napp.get("/teas/:name", (req, res) => {\n  const price = teas[req.params.name];\n  if (price === undefined) {\n    res.status(404).send("No such tea");\n    return;\n  }\n  res.send(req.params.name + " costs " + price + " euros");\n});\n\napp.post("/order", (req, res) => {\n  res.status(201).send("Ordered: " + req.body.tea);\n});\n') },
      checks: [
        { id: 'home', sel: '.tea-server #body', op: 'text', run: [['click', '[data-send="GET /"]']], eq: 'Welcome to the tea shop', expect: 'Welcome to the tea shop', label: 'GET / still says welcome', why: 'Keep the first route as it was, and keep app.listen at the end.' },
        { id: 'price', sel: '.tea-server #body', op: 'text', run: [['click', '[data-send="GET /teas/mint"]']], eq: 'mint costs 3 euros', expect: 'mint costs 3 euros', label: 'GET /teas/mint gives the price', why: 'Join req.params.name, the word costs, the price from teas, and the word euros. Mind the spaces.' },
        { id: 'missing', sel: '.tea-server #status', op: 'text', run: [['click', '[data-send="GET /teas/coffee"]']], eq: '404', expect: '404', label: 'GET /teas/coffee has status 404', why: 'Put status(404) before send.' },
        { id: 'words', sel: '.tea-server #body', op: 'text', eq: 'No such tea', expect: 'No such tea', label: 'The answer says what is wrong', why: 'Test whether the price is undefined, send No such tea, and return so nothing else is sent.' },
        { id: 'order', sel: '.tea-server #body', op: 'text', run: [['click', '[data-form="tea=black"]']], eq: 'Ordered: black', expect: 'Ordered: black', label: 'POST /order reads the form', why: 'Use app.post and req.body.tea. The line with express.urlencoded must come before the route.' },
        { id: 'made', sel: '.tea-server #status', op: 'text', eq: '201', expect: '201', label: 'The order has status 201', why: '201 means something new was made: res.status(201).send(…).' }
      ],
      visualReview: 'Run the preview and press every button. Each request should get an answer that a stranger would understand.'
    }
  });
})();
