/* Putting it together (Express, EJS and Mongoose): course section 28. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * The preview has no server and no database, so script.js holds small stand-ins, and a pretend browser that shows each request.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="list-app">\n  <h1>Practice browser</h1>\n  <button type="button" data-go="/lists/home">Open /lists/home</button>\n  <button type="button" data-go="/lists/work">Open /lists/work</button>\n  <button type="button" id="reload">Reload</button>\n\n  <div id="page">Nothing is open yet.</div>\n\n  <h2>What the browser asked</h2>\n  <ol id="log"></ol>\n</main>';
  const css = '.list-app button {\n  margin: 0 6px 8px 0;\n  padding: 8px 12px;\n  border: 1px solid #2c5f56;\n  border-radius: 6px;\n  background: #eef7f4;\n  color: #17392f;\n}\n\n#page {\n  min-height: 60px;\n  margin-bottom: 16px;\n  padding: 16px;\n  border: 2px solid #2c5f56;\n  border-radius: 8px;\n}\n\n#page h1, h2 {\n  margin-top: 0;\n  font-size: 18px;\n}\n\n#page ul {\n  padding: 0;\n  list-style: none;\n}\n\n#page input {\n  padding: 8px;\n  font: inherit;\n}\n\n#log {\n  font-family: monospace;\n}';
  const js = body => String.raw`// ---- Your server: index.js ----
const express = require("express");
const mongoose = require("mongoose");
const app = express();
app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: true }));

const itemSchema = new mongoose.Schema({
  text: { type: String, required: true },
  list: String
});
const Item = mongoose.model("Item", itemSchema);

` + body + String.raw`
app.listen(3000);

// ---- Stand-ins for Express, Mongoose, the page and a browser. Leave them as they are. ----
function require(name) {
  const tools = require.tools = require.tools || { express: makeExpress(), mongoose: makeDatabase() };
  if (!Object.hasOwn(tools, name)) { throw new Error("Cannot find module '" + name + "'"); }
  return tools[name];
}
function makeDatabase() {                     // Mongoose, with three items already stored
  let next = 0;
  const id = () => "6b2ffe00663fd5fa8454" + (0x8100 + next++).toString(16);
  const store = [["Water the plants", "home"], ["Buy soap", "home"], ["Call Omar", "work"]].map(([text, list]) => ({ _id: id(), text, list }));
  class Schema { constructor(rules) { this.rules = rules; } }
  function model(name, schema) {
    if (!(schema instanceof Schema)) { throw new Error("Give mongoose.model a name and a schema"); }
    const fits = (filter) => {
      if (filter && filter._id !== undefined && !/^[0-9a-f]{24}$/.test(filter._id)) { throw new Error('Cast to ObjectId failed for value "' + filter._id + '" (type ' + typeof filter._id + ') at path "_id" for model "' + name + '"'); }
      return (doc) => Object.keys(filter || {}).every((key) => String(doc[key]) === String(filter[key]));
    };
    const remove = (filter, all) => { const hits = store.filter(fits(filter)).slice(0, all ? undefined : 1); hits.forEach((doc) => store.splice(store.indexOf(doc), 1)); return hits; };
    return class Model {
      constructor(data) { Object.keys(schema.rules).forEach((key) => { if (data && data[key] !== undefined) { this[key] = String(data[key]); } }); }
      async save() {
        Object.keys(schema.rules).forEach((key) => { if (schema.rules[key].required && !this[key]) { throw new Error(name + " validation failed: " + key + ": " + key + " is required."); } });
        if (!this._id) { this._id = id(); store.push(Object.assign({}, this)); }
        return this;
      }
      static async create(data) { return new Model(data).save(); }
      static async find(filter) { return store.filter(fits(filter)).map((doc) => Object.assign({}, doc)); }
      static async findOne(filter) { return (await Model.find(filter))[0] || null; }
      static async findById(value) { return Model.findOne({ _id: value }); }
      static async countDocuments(filter) { return store.filter(fits(filter)).length; }
      static async deleteOne(filter) { return { acknowledged: true, deletedCount: remove(filter, false).length }; }
      static async deleteMany(filter) { return { acknowledged: true, deletedCount: remove(filter, true).length }; }
      static async findByIdAndDelete(value) { return remove({ _id: value }, false)[0] || null; }
    };
  }
  return { Schema, model, async connect() {} };
}
function makeExpress() {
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
    return { get: add("GET"), post: add("POST"), use: add(""), set() {}, listen(port, ready) { require.app.open = true; if (ready) { ready(); } } };
  };
  make.urlencoded = () => (req, res, next) => { if (req.form) { req.body = req.form; } next(); };
  return make;
}
function views(name, data) {                  // views/list.ejs, already written
  const safe = (value) => String(value).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  if (name !== "list") { throw new Error('Failed to lookup view "' + name + '" in views directory'); }
  ["title", "items"].forEach((word) => { if (!data || data[word] === undefined) { throw new Error("list.ejs: " + word + " is not defined"); } });
  const address = "/lists/" + safe(data.title);
  return "<h1>" + safe(data.title) + "</h1><ul>" + data.items.map((item) =>
    '<li><form method="post" action="' + address + '/delete"><input type="hidden" name="id" value="' + safe(item._id) + '"><button>Done</button> <span>' + safe(item.text) + "</span></form></li>").join("") +
    '</ul><form method="post" action="' + address + '"><input name="text" aria-label="New item"> <button id="add">Add</button></form>';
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
function send(method, path, form) {           // one request goes in, one answer comes out
  return new Promise((done) => {
    let status = 200, sent = false;
    const finish = (body, address) => {
      if (sent) { throw new Error("Cannot answer twice: one request gets one answer"); }
      sent = true; done({ status, body, address });
    };
    const res = {
      status(code) { status = code; return res; },
      send(value) { finish(String(value)); },
      render(name, data) { finish(views(name, data)); },
      redirect(address) { status = 302; finish("", address); }
    };
    const crash = (error) => { if (!sent) { status = 500; finish("Internal Server Error"); } console.log("The server says: " + error.message); };
    const req = { method, path, form }, steps = require.app && require.app.open ? require.app.steps : [];
    let at = 0;
    const next = () => {
      while (at < steps.length) {
        const step = steps[at++], params = !step.method || step.method === method ? match(step, path) : null;
        if (params) { req.params = params; Promise.resolve().then(() => step.run(req, res, next)).catch(crash); return; }
      }
      status = 404; finish("Cannot " + method + " " + path);
    };
    next();
    setTimeout(() => { if (!sent) { sent = true; done({ status: "no answer", body: "(The server never answered.)" }); } }, 400);
  });
}
let last = null;
async function visit(method, path, form) {    // the browser: ask, follow a redirect, show the page
  for (let hops = 0; hops < 5; hops++) {
    const answer = await send(method, path, form), line = document.createElement("li");
    line.textContent = method + " " + path + " → " + answer.status + (answer.address ? ", go to " + answer.address : "");
    document.querySelector("#log").append(line);
    if (!answer.address) {
      last = [method, path, form];
      document.querySelector("#page").innerHTML = answer.body;
      return;
    }
    method = "GET"; path = answer.address; form = undefined;
  }
}
function submit(form) { visit("POST", form.getAttribute("action"), Object.fromEntries(new FormData(form))); }
document.querySelectorAll("[data-go]").forEach((button) => button.addEventListener("click", () => visit("GET", button.dataset.go)));
document.querySelector("#reload").addEventListener("click", () => { if (last) { visit(...last); } });
document.querySelector("#page").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button && button.form) { event.preventDefault(); submit(button.form); }
});
document.querySelector("#page").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.target.matches("input")) { event.preventDefault(); submit(event.target.form); }
});`;
  const answer = 'app.get("/lists/:name", async (req, res) => {\n  const items = await Item.find({ list: req.params.name });\n  res.render("list", { title: req.params.name, items: items });\n});\n\napp.post("/lists/:name", async (req, res) => {\n  if (req.body.text) {\n    await Item.create({ text: req.body.text, list: req.params.name });\n  }\n  res.redirect("/lists/" + req.params.name);\n});\n\napp.post("/lists/:name/delete", async (req, res) => {\n  await Item.deleteOne({ _id: req.body.id });\n  res.redirect("/lists/" + req.params.name);\n});\n';

  window.WebStudioLessons.add('full-stack', {
    chapter: {
      file: 'js', track: 'server', name: 'Putting it together', short: 'Full stack', marker: 'class="list-app"', focus: 'app.get("/lists/:name"',
      label: '22 / PUTTING IT TOGETHER', title: 'Let every piece do one job.',
      sampleTitle: 'Putting it together: to-do lists',
      objective: 'Join a server, a template and a database into one small app that shows, adds and removes items, and never adds the same thing twice by accident.',
      sourceNote: 'Follows the topic list of course Section 28. The model answer was run with the real Express 5.3, EJS 7.0 and Mongoose 9.13, and the status codes were checked against MDN. There is no separate study book for this section, so its transcript has not been reviewed. The preview has no server, so stand-ins play Express, Mongoose, the template and a browser. The course keeps the items inside each list and uses a package called Lodash; here every item simply remembers the name of its list.',
      sources: [
        { label: 'Express · Routing', url: 'https://expressjs.com/en/guide/routing.html' },
        { label: 'Mongoose · Queries', url: 'https://mongoosejs.com/docs/queries.html' },
        { label: 'MDN · 302 Found', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/302' },
        { label: 'MDN · Sending form data', url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Sending_and_retrieving_form_data' }
      ],
      taskTitle: 'Show what is stored.', taskText: 'In script.js, put const items = await Item.find({ list: req.params.name }); above res.render, and pass items: items instead of items: []. Run the preview and open /lists/home.',
      challengeTitle: 'Finish the lists.', challengeText: 'Show each list from the database, add items, tick them off, and send the browser back to the list every time.',
      parts: [
        '<p>You can answer requests, fill in templates and store things. A real app does all three at once.</p>' +
        codeBlock('app.get("/lists/:name", async (req, res) => {\n  const items = await Item.find({ list: req.params.name });\n  res.render("list", { title: req.params.name, items: items });\n});', 'index.js') +
        '<p>Read it aloud: when someone opens a list, get its items, and fill the page with them. Express, Mongoose and EJS each have one line.</p>' +
        '<p>In this chapter you build to-do lists that are still there tomorrow.</p>' +
        principle('The database remembers. The template shows. The server carries things between them.'),

        '<p>Every page goes around the same loop.</p>' +
        model([['The browser', 'Asks, or sends<br>a form'], ['The server', 'Finds the route,<br>talks to the database'], ['The template', 'Becomes a page<br>with the data in it']]) +
        '<p>Before, you may have kept items in an array. An array lives in the program’s memory. When the server restarts, it is empty again. A database keeps its items on disk.</p>' +
        '<p>So the server itself should remember nothing. For each request, it asks the database again.</p>' +
        '<p>One route can serve every list. In <code>/lists/:name</code>, the name of the list comes from the address, and each item stores which list it is on:</p>' +
        codeBlock('const itemSchema = new mongoose.Schema({\n  text: { type: String, required: true },\n  list: String\n});', 'index.js', false),

        '<p>First, show a list. The route finds the items, and <code>views/list.ejs</code> writes them.</p>' +
        codeBlock('app.get("/lists/:name", async (req, res) => {\n  const items = await Item.find({ list: req.params.name });\n  res.render("list", { title: req.params.name, items: items });\n});', 'index.js') +
        '<p>In the template, a small form sits below the items. It sends one value, <code>text</code>, to the address of the same list.</p>' +
        codeBlock('<form method="post" action="/lists/<%= title %>">\n  <input name="text" aria-label="New item">\n  <button>Add</button>\n</form>', 'views/list.ejs', false) +
        '<p>Next, a route for that form. It saves the item. Then it does not show a page. It sends the browser back to the list.</p>' +
        codeBlock('app.post("/lists/:name", async (req, res) => {\n  await Item.create({ text: req.body.text, list: req.params.name });\n  res.redirect("/lists/" + req.params.name);\n});', 'index.js', false) +
        '<p>A <strong>redirect</strong> is an answer that says: go and look there. Its status is 302. The browser then asks for the list again, and the new item is on it.</p>' +
        '<p>To remove an item, the server must know which one. Each item gets its own small form, with its <code>_id</code> in a <strong>hidden</strong> field.</p>' +
        codeBlock('<input type="hidden" name="id" value="<%= item._id %>">', 'views/list.ejs', false),

        '<p>This lesson has its own page. Your server is at the top of <code>script.js</code>. The template is already written. The buttons play a browser, and the list below them shows every request.</p>' +
        task('Show what is stored.', 'Open <strong>/lists/home</strong>: the page is empty. In <code>script.js</code>, put <code>const items = await Item.find({ list: req.params.name });</code> above <code>res.render</code>. Pass <code>items: items</code> instead of <code>items: []</code>. Run the preview and open it again.') +
        '<p>Two items were waiting in the database. Now open <strong>/lists/work</strong>. It is the same route, with another name.</p>' +
        '<p>In a real project, one more line near the top opens the connection:</p>' +
        codeBlock('mongoose.connect("mongodb://localhost:27017/lists");', 'index.js', false),

        '<p>This route saves an item, and then shows the page itself.</p>' +
        codeBlock('app.post("/lists/:name", async (req, res) => {\n  await Item.create({ text: req.body.text, list: req.params.name });\n  const items = await Item.find({ list: req.params.name });\n  res.render("list", { title: req.params.name, items: items });\n});', 'index.js', false) + '<p>You add Milk, and then reload the page. If the browser asks, you choose to send the form again.</p><p><strong>What is on the list?</strong></p>',

        '<h3>No redirect after saving</h3><p>Reload repeats the last request. If that was the form, it is sent again. After every POST that changes something, use <code>res.redirect</code>.</p>' +
        '<h3>The redirect comes too early</h3>' + codeBlock('Item.create({ text: req.body.text, list: req.params.name });\nres.redirect("/lists/" + req.params.name);', 'index.js', false) +
        '<p>Without <code>await</code>, the browser may be back before the item is saved. It appears only after another reload.</p>' +
        '<h3>Deleting by text</h3><p>Two items can both say Milk. The <code>_id</code> belongs to one item only.</p>' +
        '<h3>Deleting with a link</h3><p>A GET should only show things. Browsers and search engines open links by themselves. Change things with a POST.</p>' +
        '<h3>Home and home</h3><p>To a database, these are two lists. Make names small on the way in, with <code>req.params.name.toLowerCase()</code>.</p>' +
        '<h3>Anyone can open it</h3><p>There is no login yet. Everyone who knows the address can read and change every list. You will meet logins in a later chapter.</p>',

        '<p>Make the lists work.</p>' +
        task('Finish the lists', '<code>GET /lists/:name</code> shows the items of that list. <code>POST /lists/:name</code> saves <code>req.body.text</code> on that list, but does nothing with an empty text. <code>POST /lists/:name/delete</code> removes the item with <code>req.body.id</code>. After both, send the browser back to the list.', 'challenge') +
        hint('Give me a hint', '<p>Both POST routes end with the same line: <code>res.redirect("/lists/" + req.params.name);</code>. For the empty text, put only the <code>create</code> inside an <code>if (req.body.text)</code>.</p>') +
        hint('Show one possible answer', codeBlock(answer.trim(), 'script.js', false)) +
        '<p>These routes also work with the real Express, EJS and Mongoose. When something fails in an <code>async</code> route, Express 5 answers with status 500 by itself.</p>',

        '<ul><li>Browser, server, database, template, and back: every page takes this trip.</li><li>The server asks the database for every request, and keeps nothing itself.</li><li>One route with <code>:name</code> serves every list.</li><li>After a POST: change, <code>await</code>, <code>res.redirect</code>.</li><li>Remove by <code>_id</code>, sent in a hidden field.</li></ul>' +
        principle('A POST changes something and sends you back. A GET shows how things are now.') +
        '<p>Your app works on your computer. Next, you will put it where everyone can reach it.</p>'
      ],
      prediction: { options: ['Milk, once', 'Milk, twice', 'Nothing'], answer: 1, correct: 'Yes. The page came from the POST, so reloading sends the form again. A redirect prevents this.', wrong: 'Reload repeats the last request. Which request made this page?' },
      quiz: [
        { q: 'Items were kept in an array, and the server restarts. What happens to them?', a: ['They are gone', 'They come back', 'They move to the database'], correct: 0, why: 'An array lives in the memory of the running program.' },
        { q: 'What should a route do after it saves a form?', a: ['Send “OK”', 'Render the page', 'Redirect to the page'], correct: 2, why: 'Then the last request is a GET, and reloading is harmless.' },
        { q: 'Which part decides how an item looks on the page?', a: ['The database', 'The template', 'The route'], correct: 1, why: 'The route only hands the items over.' },
        { q: 'How does the server know which item to remove?', a: ['By its place in the list', 'By its text', 'By its _id, from the form'], correct: 2, why: 'Texts can be the same, and places change. An _id does not.' },
        { q: 'The route is "/lists/:name". How many lists can it serve?', a: ['Any number', 'One', 'As many as there are templates'], correct: 0, why: 'The name comes from the address, and the find uses it.' }
      ]
    },

    drills: {
      match: { ask: 'Whose job is it?', choices: ['Express', 'Mongoose', 'EJS'],
        rows: [{ term: 'Notice that someone opened /lists/home', answer: 0 }, { term: 'Fetch the items that were saved', answer: 1 }, { term: 'Write one line of HTML for each item', answer: 2 }],
        why: 'Express hears the request, Mongoose talks to the database, and EJS makes the page.' },
      drills: [
        { name: 'find-then-render', title: 'Find, then render',
          concept: 'Get the data first, then hand it to the <b>template</b>.',
          d1: { kind: 'Fill the blank', ask: 'Show the songs of one singer.', code: 'app.get("/singers/:name", async (req, res) => {\n  const songs = {{1}} Song.find({ singer: req.{{2}}.name });\n  res.{{3}}("songs", { songs: songs });\n});',
            blanks: [{ a: 'await', lures: ['return'] }, { a: 'params', lures: ['body'] }, { a: 'render', lures: ['redirect'] }],
            why: 'The name is part of the address, so it is in <code>req.params</code>.' },
          d2: { kind: 'Spot the bug', ask: 'Every singer’s page shows the songs of all singers. Why?', code: 'const songs = await Song.find();\nres.render("songs", { songs: songs });',
            options: ['The find has no filter.', 'songs is used twice.', 'render needs await.'], answer: 0,
            why: 'Add <code>{ singer: req.params.name }</code>.' } },
        { name: 'post-then-redirect', title: 'Change, then redirect',
          concept: 'Save, wait, and send the browser <b>back</b>.',
          d1: { kind: 'Fill the blank', ask: 'Save a guest, then go back to the guest page.', code: 'app.{{1}}("/guests", async (req, res) => {\n  await Guest.create({ name: req.{{2}}.name });\n  res.{{3}}("/guests");\n});',
            blanks: [{ a: 'post', lures: ['get'] }, { a: 'body', lures: ['params'] }, { a: 'redirect', lures: ['render'] }],
            why: 'The form’s values are in <code>req.body</code>. After the redirect, the browser asks with GET.' },
          d2: { kind: 'Spot the bug', ask: 'A new guest shows up only after a second reload. Why?', code: 'Guest.create({ name: req.body.name });\nres.redirect("/guests");',
            options: ['The name is too long.', 'await is missing before create.', 'redirect needs a number.'], answer: 1,
            why: 'The browser was back before the guest was saved.' } },
        { name: 'remove-the-right-one', title: 'Remove the right one',
          concept: 'A hidden field carries the <b>_id</b>.',
          d1: { kind: 'Fill the blank', ask: 'The form of each guest sends its id. Remove that guest.', code: '<input type="{{1}}" name="id" value="<%= guest.{{2}} %>">\n\n// index.js\nawait Guest.deleteOne({ _id: req.body.{{3}} });',
            blanks: [{ a: 'hidden', lures: ['text'] }, { a: '_id', lures: ['name'] }, { a: 'id', lures: ['value'] }],
            why: 'The server reads the field by its <code>name</code>, which is <code>id</code>.' },
          d2: { kind: 'Spot the bug', ask: 'Two guests are called Kim. Kim leaves, and the wrong Kim is gone. Why?', code: 'await Guest.deleteOne({ name: req.body.name });',
            options: ['deleteOne removes both.', 'Kim is too short.', 'It removes the first guest with that name.'], answer: 2,
            why: 'Remove by <code>_id</code>. It belongs to one guest only.' } }
      ]
    },

    exercise: {
      id: 'full-stack-lists', title: 'Finish the lists',
      goal: 'In script.js, show the items of the list in the address. Save a new item from the form on that list, but nothing when the text is empty. Remove one item by its id. After each change, redirect to the list.',
      hints: [
        'Showing: const items = await Item.find({ list: req.params.name }); then res.render("list", { title: req.params.name, items: items });',
        'Adding: app.post("/lists/:name", async (req, res) => { … }); with await Item.create({ text: req.body.text, list: req.params.name }); inside if (req.body.text) { … }',
        'Removing: app.post("/lists/:name/delete", …) with await Item.deleteOne({ _id: req.body.id }); Both end with res.redirect("/lists/" + req.params.name);'
      ],
      starter: { html: html, css: css, js: js('app.get("/lists/:name", async (req, res) => {\n  res.render("list", { title: req.params.name, items: [] });\n});\n\n// 1. POST /lists/:name saves req.body.text, then redirects.\n// 2. POST /lists/:name/delete removes req.body.id, then redirects.\n') },
      solution: { html: html, css: css, js: js(answer) },
      checks: [
        { id: 'shown', sel: '.list-app #page li', op: 'count', run: [['click', '[data-go="/lists/home"]']], n: 2, expect: '2 found', label: 'The home list shows its two items', why: 'Find with { list: req.params.name } and pass the items to the template.' },
        { id: 'added', sel: '.list-app #page li:last-child span', op: 'text', run: [['type', '#page [name="text"]', 'Milk'], ['click', '#add']], eq: 'Milk', expect: 'Milk', label: 'Adding Milk puts it on the list', why: 'Save with await Item.create, on the list from the address, and then redirect.' },
        { id: 'once', sel: '.list-app #page li', op: 'count', run: [['click', '#reload']], n: 3, expect: '3 found', label: 'Reload does not add it again', why: 'End the route with res.redirect, not with res.render.' },
        { id: 'empty', sel: '.list-app #page li', op: 'count', run: [['type', '#page [name="text"]', ''], ['click', '#add']], n: 3, expect: '3 found', label: 'An empty item is ignored', why: 'Create only if (req.body.text), but redirect in every case.' },
        { id: 'done', sel: '.list-app #page li:first-child span', op: 'text', run: [['click', '#page li:nth-child(2) button']], eq: 'Water the plants', expect: 'Water the plants', label: 'Done leaves the first item alone', why: 'Remove by _id, with the id from the form.' },
        { id: 'gone', sel: '.list-app #page li', op: 'count', n: 2, expect: '2 found', label: 'Done removes one item', why: 'Use Item.deleteOne({ _id: req.body.id }), wait for it, and redirect.' },
        { id: 'work', sel: '.list-app #page li span', op: 'text', run: [['click', '[data-go="/lists/work"]']], eq: 'Call Omar', expect: 'Call Omar', label: 'The work list is a separate list', why: 'Use req.params.name in the find and in the create.' }
      ],
      visualReview: 'Run the preview, add an item, and watch the requests below. Do you see a POST with 302, and then a GET?'
    }
  });
})();
