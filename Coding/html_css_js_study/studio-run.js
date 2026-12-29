/* studio-run.js: a Run box under the worked examples (part 3 of each lesson), like the one in the Python lessons.
 * "Run and change it here" opens the example in a small editor. Run shows the page, or what console.log says.
 * The code runs in the same closed-off preview as Practice (studio-preview.js): no network, and endless loops stop.
 * Changed code is kept on this device only, never in the study record or the practice project. Reset brings the example back.
 *
 * RUNS: lesson -> { index of the code block in part 3: options }. A block without an entry gets no box.
 *   edit   which language the box holds: html, css or js
 *   code   what the box starts with, when the example on the page is only a piece of a program
 *   page   true: the lesson's own practice page and style go around the code; or html / css of its own
 *   slot   the code goes inside this element of the lesson's practice page (terminal commands, SQL, templates)
 *   tools  true: the lesson's stand-in (for Node, Express, a database...) is added; 'first' puts it before the code
 *   after  hidden JavaScript that runs after the code
 *   wide   true: Phone and Laptop buttons
 *   note   one short line above the editor
 * With none of html, page, slot or tools, a js box shows only the console. */
(function () {
  'use strict';
  var STORE = 'commonplace_web_studio_runs', MAX = 30000;
  var SQL_PLANTS = "CREATE TABLE plants (id INTEGER PRIMARY KEY, name TEXT NOT NULL, price INTEGER);\nINSERT INTO plants (id, name, price) VALUES (1, 'Fern', 8), (2, 'Rose', 12), (3, 'Cactus', 4);\n";
  var SQL_ORDERS = "CREATE TABLE orders (id INTEGER PRIMARY KEY, customer TEXT NOT NULL, plant_id INTEGER REFERENCES plants(id));\nINSERT INTO orders (id, customer, plant_id) VALUES (1, 'Mina', 2), (2, 'Omar', 1);\n";
  // the answers of the hidden setup lines are taken away again
  function sqlAfter(n) { return 'Array.from(document.querySelectorAll("#results > *")).slice(0, ' + n + ').forEach((e) => e.remove());'; }
  var READER = '<main class="reader">\n  <span class="badge">New</span>\n  <h1>Mina reads</h1>\n  <p>Three kinds of book, one chair by the window.</p>\n</main>';
  var SOUNDS = 'const sounds = { o: "Owl: hoo", r: "Rain: patter", t: "Train: clack" };\nfunction play(key) { if (sounds[key]) { document.querySelector("#now").textContent = sounds[key]; } }';
  function twoPages(first, second, one, two) { // EJS: the same template with two sets of data
    return 'partials.header = "<header>The Tea Shop</header>"; lists.summer = ' + first + '; lists.winter = ' + second + ';' +
      'document.querySelector("#summer").textContent = "' + one + '"; document.querySelector("#winter").textContent = "' + two + '"; show(lists.summer);';
  }
  var TEAS = twoPages('{ teas: [{ name: "Mint" }, { name: "Salt & Lemon" }, { name: "Black" }] }', '{ teas: [] }', 'Three teas', 'No teas');

  var RUNS = {
    html: { 0: { edit: 'html' } },
    css: { 1: { edit: 'css', page: true } },
    js: { 0: { edit: 'js', page: true } },
    'html-intermediate': { 0: { edit: 'html', page: true }, 1: { edit: 'html', note: 'You can type in this form. Sending it is switched off here.' } },
    'css-intermediate': {
      0: { edit: 'css', html: READER.replace('  <span class="badge">New</span>\n', '') },
      2: { edit: 'css', html: READER, css: '.reader { width: 260px; padding: 20px; border: 2px solid #9db8cf; }\n.badge { background: #ffe08a; color: #222; padding: 2px 8px; }\n' }
    },
    'js-basics': {
      0: { edit: 'js', code: 'function makeGreeting(name) {\n  const text = "Hello, " + name;\n  return text;\n}\n\nconsole.log(makeGreeting("Mina"));' },
      1: { edit: 'js', code: 'console.log(250 / 20);\nconsole.log(250 % 20);\n\nconsole.log("Mina".length);\nconsole.log("Mina".slice(0, 1));\nconsole.log("Mina".toUpperCase());' }
    },
    bootstrap: { 1: { edit: 'html', page: true, wide: true } },
    'bootstrap-intermediate': {
      0: { edit: 'html', page: true },
      1: { edit: 'css', html: '<main class="shelf">\n  <h1>This month’s books</h1>\n  <p>Three to choose from.</p>\n</main>', wide: true }
    },
    'js-intermediate': {
      0: { edit: 'js', code: 'const days = [40, 25, 60];\nlet total = 0;\n\nfor (let i = 0; i < days.length; i++) {\n  total = total + days[i];\n}\n\nconsole.log(total);' },
      1: { edit: 'js', code: 'let left = 100;\nlet daysNeeded = 0;\nwhile (left > 0) {\n  left = left - 30;\n  daysNeeded++;\n}\nconsole.log(daysNeeded);' },
      2: { edit: 'js', code: 'const pages = 12;   // try 0, 12 and 30\nlet text;\n\nif (pages === 0) {\n  text = "A rest day";\n} else if (pages < 30) {\n  text = "A short read";\n} else {\n  text = "A good day";\n}\n\nconsole.log(text);' }
    },
    'web-design': { 0: { edit: 'css', page: 'html' }, 1: { edit: 'css', page: 'html' } },
    'js-dom-advanced': {
      0: { edit: 'js', page: true, after: SOUNDS },
      1: { edit: 'js', page: true, after: SOUNDS, note: 'This one needs a keyboard. Click the result first, then press o, r or t.' },
      2: { edit: 'js', code: 'const key = "o";   // try "r" and "x"\nlet text;\n\nswitch (key) {\n  case "o":\n    text = "Owl";\n    break;\n  case "r":\n    text = "Rain";\n    break;\n  default:\n    text = "No sound";\n}\n\nconsole.log(text);' }
    },
    jquery: {
      1: { edit: 'js', html: '<h1>Good morning</h1>\n<p><a href="#">Back to the start</a></p>\n<input type="text" id="name" value="Mina" aria-label="Name">', css: '.big { font-size: 48px; }',
        code: '$("h1").css("color", "green");\n$("h1").addClass("big");\n$("h1").text("Good evening");\n$("a").attr("href", "#top");\n\nconsole.log($("a").attr("href"));\nconsole.log($("#name").val());' },
      2: { edit: 'js', html: '<button type="button">Socks</button>\n<button type="button">Toothbrush</button>', css: '.packed { text-decoration: line-through; background: #cde8d5; color: #222; }', note: 'After Run, press the two buttons in the result.' },
      3: { edit: 'js', html: '<h1>Packing list</h1>\n<div id="list"><button type="button">Toothbrush</button></div>' }
    },
    'command-line': { 0: { edit: 'html', lang: 'terminal', slot: 'commands', code: 'mkdir recipes\ncd recipes\ntouch soup.txt bread.txt\nls\nmv soup.txt dinner.txt\nrm bread.txt\nls\ncd ..', note: 'A practice terminal. Write one command on each line.' } },
    git: {
      0: { edit: 'html', lang: 'terminal', slot: 'commands', code: 'git init\ngit status\ngit add index.html style.css\ngit commit -m "Add the first page"\ngit status', note: 'A practice Git. Write one command on each line.' },
      2: { edit: 'html', lang: 'terminal', slot: 'commands', code: 'git init\ngit add index.html style.css\ngit commit -m "Add the first page"\n\ngit switch -c new-menu\necho "<h1>Menu</h1>" > menu.html\ngit add menu.html\ngit commit -m "Add a menu"\n\ngit switch main\ngit merge new-menu\ngit log', note: 'A practice Git, with a change on the new branch filled in.' }
    },
    node: {
      0: { edit: 'js', page: true, tools: 'first', css: 'button { display: none; }', before: 'disk["notes.txt"] = "Water the beans"; showDisk();', note: 'A practice disk holds notes.txt. Try a file name that is not there.' },
      1: { edit: 'js', page: true, tools: 'first', css: 'button { display: none; }', code: 'const fs = require("fs");\nconst text = "Water the beans";\n\nfs.writeFile("copy.txt", text, (err) => {\n  if (err) { console.log("Could not save"); return; }\n  console.log("Saved");\n});' }
    },
    express: {
      0: { edit: 'js', page: true, tools: true, note: 'After Run, press a request in the result.', code: 'const express = require("express");\nconst app = express();\n\napp.get("/teas/:name", (req, res) => {\n  res.send("You asked for " + req.params.name);\n});\n\napp.listen(3000);' },
      1: { edit: 'js', page: true, tools: true, note: 'After Run, ask for mint and then for coffee.', code: 'const express = require("express");\nconst app = express();\n\napp.get("/teas/:name", (req, res) => {\n  if (req.params.name !== "mint") {\n    res.status(404).send("No such tea");\n    return;\n  }\n  res.send("Mint tea, 3 coins");\n});\n\napp.listen(3000);' },
      2: { edit: 'js', page: true, tools: true, note: 'After Run, press one of the POST requests in the result.', code: 'const express = require("express");\nconst app = express();\n\napp.use(express.urlencoded({ extended: true }));\n\napp.post("/order", (req, res) => {\n  res.status(201).send("Ordered: " + req.body.tea);\n});\n\napp.listen(3000);' }
    },
    apis: {
      0: { edit: 'js', page: true, tools: true, note: 'After Run, press Show the weather. The service is a stand-in with invented numbers.', code: 'function show(text) {\n  document.querySelector("#result").textContent = text;\n}\n\nasync function showWeather(city) {\n  const address = "https://weather.example/today?city=" + city;\n  const response = await fetch(address);\n  const data = await response.json();\n  show(data.city + ": " + data.temperature + " degrees");\n}' },
      1: { edit: 'js', page: true, tools: true, note: 'After Run, try Kyoto, then a city it does not know, then Cut the connection.', code: 'function show(text) {\n  document.querySelector("#result").textContent = text;\n}\n\nasync function showWeather(city) {\n  const address = "https://weather.example/today?city=" + encodeURIComponent(city);\n  try {\n    const response = await fetch(address);\n    if (!response.ok) {\n      show("The service said no");\n      return;\n    }\n    const data = await response.json();\n    show(data.city + ": " + data.temperature + " degrees");\n  } catch (error) {\n    show("No answer at all");\n  }\n}' }
    },
    ejs: {
      0: { edit: 'html', slot: 'template', after: twoPages('{ member: true }', '{ member: false }', 'A member', 'A visitor'), note: 'After Run, press A member and A visitor to see both pages.' },
      1: { edit: 'html', slot: 'template', after: TEAS, note: 'After Run, press Three teas and No teas to see both pages.' },
      2: { edit: 'html', slot: 'template', after: TEAS }
    },
    sql: {
      0: { edit: 'html', lang: 'sql', slot: 'sql', before: SQL_PLANTS, after: sqlAfter(2), note: 'The table plants is already there, with Fern, Rose and Cactus.' },
      1: { edit: 'html', lang: 'sql', slot: 'sql', before: SQL_PLANTS, after: sqlAfter(2), note: 'The table plants is already there.' },
      2: { edit: 'html', lang: 'sql', slot: 'sql', before: SQL_PLANTS + SQL_ORDERS, after: sqlAfter(4), note: 'The tables plants and orders are already there.' }
    },
    mongodb: { 0: { edit: 'js', page: true, tools: true, note: 'The practice collection starts with Fern, Rose and Cactus at every run.', code: 'async function run(plants) {\n  await plants.insertOne({ name: "Mint", price: 3 });\n\n  const all = await plants.find({}).toArray();\n  all.forEach((plant) => console.log(plant.name));\n\n  await plants.updateOne({ name: "Fern" }, { $set: { price: 9 } });\n\n  await plants.deleteOne({ name: "Cactus" });\n}' } },
    mongoose: {
      0: { edit: 'js', page: true, tools: true, note: 'After Run, press Save plant. Then try an empty name, or a price of 900.', code: 'const mongoose = require("mongoose");\n\nconst plantSchema = new mongoose.Schema({\n  name: { type: String, required: [true, "Please give a name."] },\n  price: { type: Number, min: 1, max: 500 },\n  light: { type: String, enum: ["sun", "shade"] },\n  water: { type: String, default: "weekly" }\n});\nconst Plant = mongoose.model("Plant", plantSchema);\n\nasync function addPlant(form) {\n  try {\n    const plant = await Plant.create({ name: form.name, price: form.price });\n    show("Saved " + plant.name);\n  } catch (error) {\n    show(error.message);\n  }\n}\n\nasync function removePlant(id) {\n  await Plant.findByIdAndDelete(id);\n}' },
      2: { edit: 'js', page: true, tools: true, css: 'label, input, button { display: none; }', after: 'work(run);', code: 'const mongoose = require("mongoose");\nconst Plant = mongoose.model("Plant", new mongoose.Schema({ name: String, price: Number }));\n\nasync function run() {\n  const fern = await Plant.create({ name: "Fern", price: 8 });\n  const rose = await Plant.create({ name: "Rose", price: 12 });\n\n  const all = await Plant.find();\n  const one = await Plant.findById(fern._id);\n  show(all.length + " plants. The first is " + one.name);\n\n  await Plant.updateOne({ _id: fern._id }, { price: 9 }, { runValidators: true });\n  await Plant.findByIdAndDelete(rose._id);\n}' }
    },
    'full-stack': {
      0: { edit: 'js', page: true, tools: true, note: 'After Run, open both lists. The stored items and the template are already there.', code: 'const express = require("express");\nconst mongoose = require("mongoose");\nconst app = express();\napp.use(express.urlencoded({ extended: true }));\n\nconst Item = mongoose.model("Item", new mongoose.Schema({ text: String, list: String }));\n\napp.get("/lists/:name", async (req, res) => {\n  const items = await Item.find({ list: req.params.name });\n  res.render("list", { title: req.params.name, items: items });\n});\n\napp.listen(3000);' },
      2: { edit: 'js', page: true, tools: true, note: 'After Run, open a list and add an item. Watch the requests below it.', code: 'const express = require("express");\nconst mongoose = require("mongoose");\nconst app = express();\napp.use(express.urlencoded({ extended: true }));\n\nconst Item = mongoose.model("Item", new mongoose.Schema({ text: String, list: String }));\n\napp.get("/lists/:name", async (req, res) => {\n  const items = await Item.find({ list: req.params.name });\n  res.render("list", { title: req.params.name, items: items });\n});\n\napp.post("/lists/:name", async (req, res) => {\n  await Item.create({ text: req.body.text, list: req.params.name });\n  res.redirect("/lists/" + req.params.name);\n});\n\napp.listen(3000);' }
    },
    deploying: {
      0: { edit: 'js', page: true, tools: true, before: 'const packageJson = JSON.stringify({ scripts: { start: "node index.js" }, dependencies: { express: "1", mongoose: "1" } });\nconst gitignore = "node_modules\\n.env";\nconst dotEnv = "DATABASE_URL=mongodb://localhost:27017/shop";\nconst hostSettings = { DATABASE_URL: "mongodb+srv://shop:tulip42@cluster.example/shop" };', note: 'After Run, press both buttons. Then try only 3000.', code: 'function program(process, require) {\n  const express = require("express");\n  const mongoose = require("mongoose");\n  const app = express();\n\n  mongoose.connect(process.env.DATABASE_URL);\n\n  app.get("/", (req, res) => {\n    res.send("The plant shop is open");\n  });\n\n  const port = process.env.PORT || 3000;\n  app.listen(port);\n}' },
      1: { edit: 'js', page: true, tools: true, before: 'const packageJson = JSON.stringify({ scripts: { start: "node index.js" }, dependencies: { express: "1", mongoose: "1" } });\nconst gitignore = "node_modules\\n.env";\nconst dotEnv = "DATABASE_URL=mongodb://localhost:27017/shop";\nconst hostSettings = { DATABASE_URL: "mongodb+srv://shop:tulip42@cluster.example/shop" };', note: 'After Run, press both buttons. Then try "mongodb://localhost:27017/shop" as the address.', code: 'function program(process, require) {\n  const express = require("express");\n  const mongoose = require("mongoose");\n  const app = express();\n\n  mongoose.connect(process.env.DATABASE_URL);\n\n  app.get("/", (req, res) => {\n    res.send("The plant shop is open");\n  });\n\n  app.listen(process.env.PORT || 3000);\n}' }
    },
    'rest-api': {
      0: { edit: 'js', page: true, tools: true, note: 'After Run, ask for book 2 and for book 99.', code: 'const express = require("express");\nconst app = express();\napp.use(express.json());\n\nconst books = [\n  { id: 1, title: "Night Sky", pages: 120 },\n  { id: 2, title: "Tea at Sea", pages: 200 }\n];\n\napp.get("/books/:id", (req, res) => {\n  const book = books.find((book) => book.id === Number(req.params.id));\n  if (!book) {\n    res.status(404).json({ message: "No such book" });\n    return;\n  }\n  res.json(book);\n});\n\napp.listen(3000);' },
      1: { edit: 'js', page: true, tools: true, note: 'After Run, send the first POST. Look at the status and the new id.', code: 'const express = require("express");\nconst app = express();\napp.use(express.json());\n\nconst books = [\n  { id: 1, title: "Night Sky", pages: 120 },\n  { id: 2, title: "Tea at Sea", pages: 200 }\n];\nlet nextId = 3;\n\napp.post("/books", (req, res) => {\n  const book = { id: nextId, title: req.body.title, pages: req.body.pages };\n  nextId++;\n  books.push(book);\n  res.status(201).json(book);\n});\n\napp.listen(3000);' }
    }
  };

  /* ---------- the files that run ---------- */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function standIn(js) { var at = js.search(/\/\/ ---- (?:A stand-in|Stand-ins)/); if (at < 0) throw new Error('This lesson has no stand-in.'); return js.slice(at); }
  function build(run, code, starter) {
    var before = run.before || '', files = { html: run.html || '', css: run.css || '', js: '' };
    if (run.slot) {
      files.html = starter.html.replace(new RegExp('(<(pre|textarea) id="' + run.slot + '"[^>]*>)[\\s\\S]*?(</\\2>)'), function (all, open, tag, close) { return open + '\n' + esc(before + code) + '\n' + close; });
      files.css = starter.css + '\n' + files.css; files.js = starter.js + '\n' + (run.after || '');
      return files;
    }
    if (run.page) { files.html = starter.html; if (run.page === true && run.edit !== 'css') files.css = starter.css + '\n' + files.css; }
    if (run.edit === 'html') files.html = code;
    else if (run.edit === 'css') files.css += code;
    else {
      var tools = run.tools ? standIn(starter.js) : '';
      files.js = (run.tools === 'first' ? [tools, before, code, run.after] : [before, code, tools, run.after]).filter(Boolean).join('\n\n');
    }
    return files;
  }

  /* ---------- changed code, on this device only ---------- */
  function read() { try { var v = JSON.parse(localStorage.getItem(STORE)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } }
  function keep(id, code) {
    var all = read(); if (code === null) delete all[id]; else all[id] = code;
    try { localStorage.setItem(STORE, JSON.stringify(all)); return true; } catch (_) { return false; }
  }

  /* ---------- the box ---------- */
  var boxes = [];
  function stop(except) { boxes.forEach(function (b) { if (b !== except) b.stop(); }); }
  function mount(block, run, id, starter) {
    var original = run.code || block.querySelector('pre code').textContent.replace(/\s+$/, '');
    var consoleOnly = run.edit === 'js' && !run.html && !run.page;
    var box = document.createElement('div'); box.className = 'wb-run'; box.dataset.run = id;
    box.innerHTML = '<button type="button" class="wb-run-open" data-run-do="open">▶ Run and change it here</button><div class="wb-run-box" hidden>' +
      (run.note ? '<div class="wb-run-note">' + esc(run.note) + '</div>' : '') +
      '<textarea class="wb-run-code" rows="4" wrap="off" maxlength="' + MAX + '" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" aria-label="Your code for this example"></textarea>' +
      '<div data-run-keys></div>' +
      '<div class="wb-run-bar"><button type="button" class="wb-run-go" data-run-do="run">▶ Run</button><button type="button" data-run-do="stop" hidden>■ Stop</button><button type="button" data-run-do="reset" hidden>Reset</button>' +
      '<span class="wb-run-say" role="status"></span></div>' +
      (run.wide ? '<div class="wb-run-widths" aria-label="Screen width" hidden><button type="button" data-run-width="360" aria-pressed="true">Phone</button><button type="button" data-run-width="900" aria-pressed="false">Laptop</button></div>' : '') +
      '<div class="wb-run-page' + (consoleOnly ? ' wb-run-unseen' : '') + '" hidden></div><pre class="wb-run-log" tabindex="0" aria-label="Console output" hidden></pre></div>';
    block.insertAdjacentElement('afterend', box);
    var $ = function (s) { return box.querySelector(s); }, area = $('textarea'), say = $('.wb-run-say'), page = $('.wb-run-page'), log = $('.wb-run-log');
    var lines = [], undo = null, on = false, api;
    var preview = window.WebStudioPreview.create({
      container: page,
      onStatus: function (text, error) {
        if (!on) return;
        say.dataset.error = String(!!error);
        if (error) { say.textContent = text; page.hidden = true; idle(); }
        else if (/^Preview running/.test(text)) { if (consoleOnly) { idle(); setTimeout(settled, 60); } else say.textContent = 'Running. You can use the result below.'; }
      },
      onLog: function (m) { lines.push(m.replace(/^log: /, '')); log.textContent = lines.join('\n').slice(-6000); log.hidden = false; }
    });
    function idle() { $('[data-run-do="stop"]').hidden = true; $('.wb-run-go').hidden = false; }
    function settled() { if (on && say.dataset.error !== 'true') say.textContent = lines.length ? 'Done.' : 'It ran, but showed nothing. Use console.log() to see a value.'; }
    function fit() { area.style.height = 'auto'; area.style.height = Math.max(110, area.scrollHeight + 2) + 'px'; }
    function resetLabel() { var b = $('[data-run-do="reset"]'); b.textContent = undo !== null ? 'Undo reset' : 'Reset'; b.hidden = undo === null && area.value === original; }
    function changed() { fit(); resetLabel(); if (!keep(id, area.value === original ? null : area.value)) say.textContent = 'This device could not keep your change.'; }
    function show(focus) {
      $('.wb-run-open').hidden = true; $('.wb-run-box').hidden = false; fit(); resetLabel();
      if (window.WebStudioKeys && !run.lang) window.WebStudioKeys.attach({ host: $('[data-run-keys]'), area: function () { return area; }, lang: function () { return run.edit; } });
      if (focus) area.focus({ preventScroll: true });
    }
    function width(px) { box.querySelectorAll('[data-run-width]').forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.runWidth) === px)); }); preview.setWidth(px); }
    function go() {
      if (!area.value.trim()) { say.textContent = 'Write some code first.'; area.focus(); return; }
      stop(api); on = true; lines = []; log.textContent = ''; log.hidden = true; page.hidden = false; say.dataset.error = 'false'; say.textContent = 'Running…';
      $('[data-run-do="stop"]').hidden = false; $('.wb-run-go').hidden = !consoleOnly ? false : true;
      if (run.wide) { $('.wb-run-widths').hidden = false; width(Number($('[data-run-width][aria-pressed=true]').dataset.runWidth)); }
      preview.run(build(run, area.value, starter));
    }
    api = { stop: function () { if (!on) return; on = false; preview.stop(); page.hidden = true; if (run.wide) $('.wb-run-widths').hidden = true; idle(); say.dataset.error = 'false'; say.textContent = ''; } };
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.runWidth) width(Number(b.dataset.runWidth));
      else if (b.dataset.runDo === 'open') show(true);
      else if (b.dataset.runDo === 'run') go();
      else if (b.dataset.runDo === 'stop') { api.stop(); say.textContent = 'Stopped.'; }
      else if (b.dataset.runDo === 'reset') { var old = undo; undo = old === null ? area.value : null; area.value = old === null ? original : old; changed(); }
    });
    area.addEventListener('input', function () { undo = null; changed(); });
    area.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); } });
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }); });   // the page's own shortcuts must not fire here
    var saved = read()[id]; area.value = typeof saved === 'string' ? saved.slice(0, MAX) : original;
    if (typeof saved === 'string') show(false);
    boxes.push(api);
  }
  function render(ctx) {
    stop(); boxes = [];
    var runs = ctx.part === 2 && RUNS[ctx.lesson]; if (!runs) return;
    var blocks = ctx.prose.querySelectorAll('.wb-codeblock');
    Object.keys(runs).forEach(function (i) { if (blocks[i]) mount(blocks[i], runs[i], ctx.lesson + ':' + i, Object.assign({ html: '', css: '', js: '' }, ctx.starter)); });
  }
  window.WebStudioRun = { render: render, stop: function () { stop(); }, _test: { RUNS: RUNS, build: build } };
})();
