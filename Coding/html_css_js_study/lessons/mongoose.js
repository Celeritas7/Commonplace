/* Mongoose: course section 27. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * The preview cannot reach a database, so script.js holds a small stand-in for Mongoose.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="goose-desk">\n  <h1>Plant desk</h1>\n  <label for="name">Name</label>\n  <input type="text" id="name" value="Fern">\n  <label for="price">Price</label>\n  <input type="text" id="price" value="8">\n  <button type="button" id="save">Save plant</button>\n  <p id="message">Nothing yet.</p>\n\n  <h2>In the database</h2>\n  <ul id="plants"></ul>\n</main>';
  const css = '.goose-desk label, .goose-desk input {\n  display: block;\n  margin-bottom: 8px;\n}\n\n.goose-desk button {\n  margin: 0 6px 8px 0;\n  padding: 8px 12px;\n  border: 1px solid #8a2b3c;\n  border-radius: 6px;\n  background: #fcf0f2;\n  color: #5e1b28;\n}\n\nh2 {\n  font-size: 18px;\n}\n\n#message {\n  font-weight: bold;\n}\n\n#plants {\n  padding: 0;\n  list-style: none;\n}\n\n#plants li {\n  margin-bottom: 8px;\n  padding: 8px 12px;\n  border-left: 4px solid #8a2b3c;\n  background: #fbf6f7;\n}';
  const js = body => String.raw`// ---- Your program: index.js ----
const mongoose = require("mongoose");

` + body + String.raw`
// ---- A stand-in for Mongoose and its database. Leave it as it is. ----
function show(text) {
  document.querySelector("#message").textContent = text;
}
function require(name) {
  if (name !== "mongoose") { throw new Error("Cannot find module '" + name + "'"); }
  const store = require.store = [];
  let next = 0;
  class Schema { constructor(rules) { this.rules = rules; } }
  const word = (rule, standard) => Array.isArray(rule) ? { limit: rule[0], text: rule[1] || standard } : { limit: rule, text: standard };
  const wrong = (model, errors) => {
    const error = new Error((model ? model + " validation" : "Validation") + " failed: " + Object.keys(errors).map((key) => key + ": " + errors[key].message).join(", "));
    error.name = "ValidationError"; error.errors = errors;
    return error;
  };
  function cast(type, value) {              // text to number and so on; undefined means that it did not fit
    if (value === null || value === undefined) { return value; }
    if (type === String) { return typeof value === "object" ? undefined : String(value); }
    if (type === Number) { if (value === "") { return null; } const n = typeof value === "object" ? NaN : Number(value); return Number.isNaN(n) ? undefined : n; }
    if (type === Boolean) { return [true, "true", 1, "1", "yes"].includes(value) ? true : [false, "false", 0, "0", "no"].includes(value) ? false : undefined; }
    return value;
  }
  function check(model, rules, data, only) {  // the values to keep, or a ValidationError
    const doc = {}, errors = {};
    Object.keys(rules).filter((path) => !only || Object.hasOwn(data, path)).forEach((path) => {
      const rule = typeof rules[path] === "function" || Array.isArray(rules[path]) ? { type: rules[path] } : rules[path];
      const type = rule.type, bad = (text) => { if (!errors[path]) { errors[path] = { message: text, path }; } };
      let value = data[path];
      if (value === undefined && rule.default !== undefined) { value = typeof rule.default === "function" ? rule.default() : rule.default; }
      const fitted = cast(type, value);
      if (value !== undefined && value !== null && fitted === undefined) { bad("Cast to " + type.name + ' failed for value "' + value + '" (type ' + typeof value + ') at path "' + path + '"' + (only ? "" : ' for model "' + model + '"')); return; }
      value = typeof fitted === "string" && rule.trim ? fitted.trim() : fitted;
      const missing = value === undefined || value === null || value === "";
      if (rule.required) { const need = word(rule.required, "Path " + String.fromCharCode(96) + path + String.fromCharCode(96) + " is required."); if (need.limit && missing) { bad(need.text); } }
      const tick = String.fromCharCode(96), about = "Path " + tick + path + tick + " (" + tick + value + tick + ", length " + String(value).length + ")", plain = "Path " + tick + path + tick + " (" + value + ")";
      if (!missing) {
        const min = word(rule.min, plain + " is less than minimum allowed value (" + word(rule.min).limit + ").");
        const max = word(rule.max, plain + " is more than maximum allowed value (" + word(rule.max).limit + ").");
        const short = word(rule.minlength || rule.minLength, about + " is shorter than the minimum allowed length (" + word(rule.minlength || rule.minLength).limit + ")."), long = word(rule.maxlength || rule.maxLength, about + " is longer than the maximum allowed length (" + word(rule.maxlength || rule.maxLength).limit + ").");
        if (min.limit !== undefined && value < min.limit) { bad(min.text); }
        if (max.limit !== undefined && value > max.limit) { bad(max.text); }
        if (short.limit !== undefined && value.length < short.limit) { bad(short.text); }
        if (long.limit !== undefined && value.length > long.limit) { bad(long.text); }
        if (rule.enum && !(Array.isArray(rule.enum) ? rule.enum : rule.enum.values).includes(value)) { bad(tick + value + tick + " is not a valid enum value for path " + tick + path + tick + "."); }
      }
      if (value !== undefined) { doc[path] = value; }
    });
    if (Object.keys(errors).length) { throw wrong(model, errors); }
    return doc;
  }
  const fits = (doc, filter) => Object.keys(filter).every((key) => {
    const want = filter[key], have = doc[key];
    if (want === null || typeof want !== "object") { return key === "_id" ? String(have) === String(want) : have === want; }
    return Object.keys(want).every((sign) => {
      const tests = { "$lt": have < want[sign], "$lte": have <= want[sign], "$gt": have > want[sign], "$gte": have >= want[sign], "$ne": have !== want[sign] };
      if (!Object.hasOwn(tests, sign)) { throw new Error("This practice Mongoose does not know " + sign); }
      return tests[sign];
    });
  });
  // A question can be sorted and limited, and is answered when you await it.
  function ask(work) {
    let by = {}, most = Infinity;
    const question = {
      sort(how) { by = typeof how === "string" ? { [how.replace("-", "")]: how[0] === "-" ? -1 : 1 } : how; return question; },
      limit(n) { most = n; return question; },
      then(yes, no) {
        return Promise.resolve().then(() => {
          const found = work();
          if (!Array.isArray(found)) { return found; }
          return found.sort((a, b) => Object.keys(by).reduce((o, key) => o || by[key] * (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0), 0)).slice(0, most);
        }).then(yes, no);
      },
      catch(no) { return question.then(undefined, no); }
    };
    return question;
  }
  function model(name, schema) {
    if (!(schema instanceof Schema)) { throw new Error("Give mongoose.model a name and a schema"); }
    const known = (data) => Object.fromEntries(Object.keys(data).filter((key) => Object.hasOwn(schema.rules, key)).map((key) => [key, data[key]]));
    class Model {
      constructor(data) { Object.assign(this, known(data || {})); }
      async save() {
        const doc = check(name, schema.rules, this);
        Object.assign(this, doc);
        if (this._id === undefined) { this._id = "6b2ffe00663fd5fa8454" + (0x8100 + next++).toString(16); store.push({ _id: this._id }); }
        Object.assign(store.find((d) => d._id === this._id), JSON.parse(JSON.stringify(doc)));
        return this;
      }
      static async create(data) { return new Model(data).save(); }
      static wrap(doc) { if (!doc) { return null; } const one = new Model(doc); one._id = doc._id; return one; }
      static find(filter = {}) { return ask(() => store.filter((d) => fits(d, filter)).map(Model.wrap)); }
      static findOne(filter = {}) { return ask(() => Model.wrap(store.find((d) => fits(d, filter)))); }
      static findById(id) { return Model.findOne({ _id: id }); }
      static countDocuments(filter = {}) { return ask(() => store.filter((d) => fits(d, filter)).length); }
      static change(hit, data, options) {
        const values = known(Object.assign({}, data, data.$set)), types = {};
        Object.keys(schema.rules).forEach((key) => { types[key] = { type: schema.rules[key].type || schema.rules[key] }; });
        const kept = check("", options && options.runValidators ? schema.rules : types, values, true);
        if (hit) { Object.assign(hit, kept); }
      }
      static updateOne(filter, data, options) { return ask(() => { const hit = store.find((d) => fits(d, filter)); Model.change(hit, data, options); return { acknowledged: true, matchedCount: hit ? 1 : 0 }; }); }
      static findByIdAndUpdate(id, data, options) { return ask(() => { const hit = store.find((d) => fits(d, { _id: id })), old = Model.wrap(hit); Model.change(hit, data, options); return options && options.new ? Model.wrap(hit) : old; }); }
      static remove(filter, all) { const hits = store.filter((d) => fits(d, filter)).slice(0, all ? undefined : 1); hits.forEach((d) => store.splice(store.indexOf(d), 1)); return hits; }
      static deleteOne(filter = {}) { return ask(() => ({ acknowledged: true, deletedCount: Model.remove(filter, false).length })); }
      static deleteMany(filter = {}) { return ask(() => ({ acknowledged: true, deletedCount: Model.remove(filter, true).length })); }
      static findByIdAndDelete(id) { return ask(() => Model.wrap(Model.remove({ _id: id }, false)[0])); }
    }
    return Model;
  }
  return { Schema, model, async connect() {} };
}
function draw() {
  document.querySelector("#plants").replaceChildren(...require.store.map((doc) => {
    const item = document.createElement("li"), text = document.createElement("div"), button = document.createElement("button");
    item.dataset.name = doc.name;
    Object.keys(doc).filter((key) => key !== "_id").forEach((key) => {
      const value = document.createElement("span");
      value.dataset.field = key;
      value.textContent = doc[key];
      text.append(key + ": ", value, "  ");
    });
    button.type = "button";
    button.textContent = "Remove";
    button.addEventListener("click", () => work(() => removePlant(doc._id)));
    item.append(text, button);
    return item;
  }));
}
function work(job) {
  Promise.resolve().then(job).catch((error) => show("Nobody caught this " + error.name + ".")).then(draw);
}
document.querySelector("#save").addEventListener("click", () => {
  const form = { name: document.querySelector("#name").value, price: document.querySelector("#price").value };
  work(() => addPlant(form));
});`;
  const answer = 'const plantSchema = new mongoose.Schema({\n  name: { type: String, required: [true, "Please give the plant a name."] },\n  price: { type: Number, min: [1, "A plant costs at least 1 euro."] },\n  water: { type: String, default: "weekly" }\n});\nconst Plant = mongoose.model("Plant", plantSchema);\n\nasync function addPlant(form) {\n  try {\n    const plant = await Plant.create({ name: form.name, price: form.price });\n    show("Saved " + plant.name);\n  } catch (error) {\n    show(Object.values(error.errors)[0].message);\n  }\n}\n\nasync function removePlant(id) {\n  const plant = await Plant.findByIdAndDelete(id);\n  show("Removed " + plant.name);\n}\n';

  window.WebStudioLessons.add('mongoose', {
    chapter: {
      file: 'js', track: 'server', name: 'Mongoose', short: 'Mongoose', marker: 'class="goose-desk"', focus: 'price: Number',
      label: '21 / MONGOOSE', title: 'Put a guard at the door.',
      sampleTitle: 'Mongoose: a plant desk',
      objective: 'Describe your data once, let Mongoose refuse what does not fit, and tell the visitor why.',
      sourceNote: 'Follows the topic list of course Section 27 and was checked against Mongoose’s own documentation. The model answer and the examples were run with the real Mongoose 9.13 and MongoDB 8.0. There is no separate study book for this section, so its transcript has not been reviewed. In the practice, a small stand-in plays the part of Mongoose and its database, and forgets everything at each run.',
      sources: [
        { label: 'Mongoose · Getting started', url: 'https://mongoosejs.com/docs/index.html' },
        { label: 'Mongoose · Validation', url: 'https://mongoosejs.com/docs/validation.html' }
      ],
      taskTitle: 'Add a rule.', taskText: 'In script.js, change price: Number to price: { type: Number, min: 1 }. Run the preview, type 0 as the price and press Save plant.',
      challengeTitle: 'A desk with manners.', challengeText: 'Refuse plants without a name or a fair price, say why, fill in a missing fact, and remove plants.',
      parts: [
        '<p>MongoDB takes whatever you give it. A plant without a name? Saved. A price of <code>"cheap"</code>? Saved.</p>' +
        '<p>A month later, your page says “undefined costs cheap euros”.</p>' +
        '<p><strong>Mongoose</strong> is a package that stands between your program and MongoDB. You tell it once what a plant looks like. It checks every plant on the way in.</p>' +
        codeBlock('const plantSchema = new mongoose.Schema({\n  name: String,\n  price: Number\n});', 'index.js') +
        principle('Stop bad data at the door. Inside, it is much harder to find.') +
        '<p>Here a small stand-in plays Mongoose, so you can practise in the page.</p>',

        '<p>Three words to learn.</p>' +
        model([['Schema', 'The plan:<br>which fields, which types'], ['Model', 'The tool:<br>Plant.find, Plant.create'], ['Document', 'One plant,<br>ready to save']]) +
        codeBlock('const mongoose = require("mongoose");\nawait mongoose.connect("mongodb://127.0.0.1:27017/shop");\n\nconst plantSchema = new mongoose.Schema({ name: String, price: Number });\nconst Plant = mongoose.model("Plant", plantSchema);', 'index.js', false) +
        '<p>The model has the singular name, <code>"Plant"</code>. Mongoose makes a collection from it with a small letter and a plural: <code>plants</code>.</p>' +
        '<p>Mongoose also turns values into the right type when it can. A form sends the text <code>"8"</code>, and the number 8 is saved. A field that is not in the schema is left out.</p>',

        '<p>Give a field its own object to add rules.</p>' +
        codeBlock('const plantSchema = new mongoose.Schema({\n  name: { type: String, required: [true, "Please give a name."] },\n  price: { type: Number, min: 1, max: 500 },\n  light: { type: String, enum: ["sun", "shade"] },\n  water: { type: String, default: "weekly" }\n});', 'index.js') +
        '<ul><li><code>required</code>: may not be missing or empty.</li><li><code>min</code> and <code>max</code>: limits for a number.</li><li><code>enum</code>: only one of these.</li><li><code>default</code>: used when nothing is given.</li></ul>' +
        '<p>With a list of two, the second is your own message.</p>' +
        '<p>When a rule is broken, <code>create</code> throws an error, and nothing is saved. The reasons are in <code>error.errors</code>, one for each field.</p>' +
        codeBlock('try {\n  await Plant.create({ price: 8 });\n} catch (error) {\n  error.errors.name.message   // "Please give a name."\n}', 'index.js', false) +
        '<p>The rest is like MongoDB, only shorter:</p>' +
        codeBlock('const all = await Plant.find();\nconst one = await Plant.findById(id);\nawait Plant.updateOne({ _id: id }, { price: 9 }, { runValidators: true });\nawait Plant.findByIdAndDelete(id);', 'index.js', false) +
        '<p>There is no <code>toArray</code>, and <code>$set</code> is added for you.</p>',

        '<p>This lesson has its own page. The form calls your <code>addPlant</code>, and the Remove buttons will call <code>removePlant</code>. The database is empty at each run.</p>' +
        task('Add a rule.', 'Change <code>price: Number</code> to <code>price: { type: Number, min: 1 }</code>. Run the preview, type <code>0</code> as the price and press <strong>Save plant</strong>. Nothing is saved.') +
        '<ol><li>Now save a plant for 8. The list shows it.</li><li>Type <code>cheap</code> as the price. Even without a rule, that is not a number.</li></ol>' +
        '<p>The message “Nobody caught this ValidationError” is for you, not for a visitor. You will make it friendly in the challenge.</p>' +
        '<p>In a project, install it with <code>npm install mongoose</code>. The driver from the last chapter comes along with it.</p>',

        '<p>The schema has <code>name: String</code> and <code>price: Number</code>, without other rules.</p>' +
        codeBlock('const plant = await Plant.create({ name: "Ivy", price: "7", color: "green" });\nconsole.log(plant.price + 1, plant.color);', 'index.js', false) + '<p><strong>What is logged?</strong></p>',

        '<h3>Rules that sleep during updates</h3>' + codeBlock('await Plant.updateOne({ _id: id }, { price: -4 });', 'index.js', false) +
        '<p>This saves -4. The rules are checked when you <code>create</code> or <code>save</code>. For an update, add <code>{ runValidators: true }</code> as the third value.</p>' +
        '<h3>Showing the raw error</h3><p>“Plant validation failed: price: Path…” helps nobody. Show your own message, next to the right field.</p>' +
        '<h3>Forgetting await</h3><p><code>const all = Plant.find();</code> is a question that nobody has asked yet. Put <code>await</code> in front.</p>' +
        '<h3>Rules only in the page</h3><p><code>&lt;input required&gt;</code> is friendly, but a visitor can go around it. The schema on the server has the last word.</p>' +
        '<h3>Copy or link?</h3><p>A plant can hold its care notes inside itself. That is <strong>embedding</strong>, and it suits things that belong to one plant only. A grower with many plants gets a model of their own, and each plant keeps the grower’s <code>_id</code>. Then <code>Plant.find().populate("grower")</code> fetches both.</p>',

        '<p>Give the desk good manners.</p>' +
        task('A desk with manners', 'A plant needs a name; if not, show <code>Please give the plant a name.</code> The price is at least 1; if not, show <code>A plant costs at least 1 euro.</code> Add a field <code>water</code> that is <code>weekly</code> when nothing is given. After saving, show <code>Saved Fern</code>. Make Remove work, and show <code>Removed Fern</code>.', 'challenge') +
        hint('Give me a hint', '<p>Put your messages in the schema: <code>required: [true, "…"]</code> and <code>min: [1, "…"]</code>. In <code>catch</code>, <code>Object.values(error.errors)[0].message</code> is the first one. <code>findByIdAndDelete</code> gives you the plant it removed.</p>') +
        hint('Show one possible answer', codeBlock(answer.trim(), 'script.js', false)) +
        '<p>This code also works with the real Mongoose. There, a lost connection lands in <code>catch</code> too, and has no <code>errors</code>. A real site would test <code>error.name === "ValidationError"</code> first.</p>',

        '<ul><li>A schema is the plan, a model is the tool, and a document is one thing.</li><li><code>required</code>, <code>min</code>, <code>enum</code> and <code>default</code> are rules you write once.</li><li>A broken rule throws a <code>ValidationError</code>. Catch it, and show your own words.</li><li>Updates check the rules only with <code>runValidators: true</code>.</li></ul>' +
        principle('Write the rules in one place, on the server, in words a visitor understands.') +
        '<p>You now have all the pieces: a server, pages made from templates, and a database with a guard. Next, you will put them together.</p>'
      ],
      prediction: { options: ['8 undefined', '71 green', 'An error, and nothing is saved'], answer: 0, correct: 'Yes. "7" became the number 7, and color is not in the schema, so it was left out.', wrong: 'Two things happen on the way in: types are fixed, and unknown fields are dropped.' },
      quiz: [
        { q: 'What is a schema?', a: ['A saved plant', 'The plan of fields, types and rules', 'A kind of database'], correct: 1, why: 'The model is made from it, and every document is checked against it.' },
        { q: 'Which rule fills in a missing value?', a: ['required', 'enum', 'default'], correct: 2, why: 'required would refuse the document instead.' },
        { q: 'A rule is broken in Plant.create. What happens?', a: ['It throws a ValidationError and saves nothing', 'It saves the good fields', 'It asks the visitor'], correct: 0, why: 'Use try and catch, and read error.errors for the reasons.' },
        { q: 'The model is called "Book". Which collection does it use?', a: ['Book', 'books', 'mongoose'], correct: 1, why: 'Mongoose makes it small and plural.' },
        { q: 'When does updateOne check your min rule?', a: ['Always', 'Never', 'With runValidators: true'], correct: 2, why: 'By default, an update fixes types but does not check such rules.' }
      ]
    },

    drills: {
      match: { ask: 'Which rule do you need?', choices: ['required', 'enum', 'default'],
        rows: [{ term: 'never empty', answer: 0 }, { term: 'one of three', answer: 1 }, { term: 'fill it in', answer: 2 }],
        why: 'required refuses an empty value, enum allows only a list, and default fills a gap.' },
      drills: [
        { name: 'write-a-schema', title: 'Write a schema',
          concept: 'Schema first, then the <b>model</b>.',
          d1: { kind: 'Fill the blank', ask: 'Describe a song and make the tool for it.', code: 'const songSchema = new mongoose.{{1}}({\n  name: {{2}},\n  seconds: Number\n});\nconst Song = mongoose.{{3}}("Song", songSchema);',
            blanks: [{ a: 'Schema', lures: ['Song'] }, { a: 'String', lures: ['"text"'] }, { a: 'model', lures: ['find'] }],
            why: '<code>String</code> and <code>Number</code> are JavaScript’s own names, with a capital and without quotes.' },
          d2: { kind: 'Spot the bug', ask: 'Songs are saved, but the singer is always missing. Why?', code: 'const songSchema = new mongoose.Schema({ name: String });\n// …\nawait Song.create({ name: "Rain", singer: "Mina" });',
            options: ['singer is not in the schema.', 'Mina must be a number.', 'create saves one field only.'], answer: 0,
            why: 'Mongoose leaves out what the schema does not know. Add <code>singer: String</code>.' } },
        { name: 'add-rules', title: 'Add rules',
          concept: 'A rule with your own words: <code>[limit, "message"]</code>.',
          d1: { kind: 'Fill the blank', ask: 'A score must be there, and it may not go above 10.', code: 'score: {\n  {{1}}: Number,\n  {{2}}: [true, "Please give a score."],\n  {{3}}: [10, "Ten is the most."]\n}',
            blanks: [{ a: 'type', lures: ['kind'] }, { a: 'required', lures: ['default'] }, { a: 'max', lures: ['min'] }],
            why: 'As soon as a field has rules, its type goes into <code>type</code>.' },
          d2: { kind: 'Spot the bug', ask: 'The rule says min: 1, and still a price of -4 got in. How?', code: 'await Plant.updateOne({ name: "Fern" }, { price: -4 });',
            options: ['-4 is text.', 'min works only for ages.', 'Updates skip the rules unless you ask.'], answer: 2,
            why: 'Add <code>{ runValidators: true }</code> as the third value.' } },
        { name: 'catch-the-reason', title: 'Catch the reason',
          concept: 'The reasons are in <code>error.errors</code>, by <b>field</b>.',
          d1: { kind: 'Fill the blank', ask: 'Show why a plant was refused.', code: '{{1}} {\n  await Plant.create(form);\n} {{2}} (error) {\n  show(error.errors.name.{{3}});\n}',
            blanks: [{ a: 'try', lures: ['if'] }, { a: 'catch', lures: ['else'] }, { a: 'message', lures: ['required'] }],
            why: 'The message is the one you wrote in the schema.' },
          d2: { kind: 'Spot the bug', ask: 'The page says “Saved” even when the plant is refused. Why?', code: 'Plant.create(form);\nshow("Saved");',
            options: ['form is empty.', 'await is missing, so nobody waits for the answer.', 'show comes too late.'], answer: 1,
            why: 'With <code>await</code>, a refusal throws before the second line runs.' } }
      ]
    },

    exercise: {
      id: 'mongoose-plant-desk', title: 'A desk with manners',
      goal: 'In script.js, refuse a plant without a name with Please give the plant a name. Refuse a price under 1 with A plant costs at least 1 euro. Give water the default weekly. Show Saved and the name after saving. Make Remove work, and show Removed and the name.',
      hints: [
        'In the schema: name: { type: String, required: [true, "Please give the plant a name."] } and price: { type: Number, min: [1, "A plant costs at least 1 euro."] } and water: { type: String, default: "weekly" }',
        'In addPlant, put the lines in try, and in catch (error) use show(Object.values(error.errors)[0].message);',
        'In removePlant: const plant = await Plant.findByIdAndDelete(id); then show("Removed " + plant.name);'
      ],
      starter: { html: html, css: css, js: js('const plantSchema = new mongoose.Schema({\n  name: String,\n  price: Number\n});\nconst Plant = mongoose.model("Plant", plantSchema);\n\nasync function addPlant(form) {\n  const plant = await Plant.create({ name: form.name, price: form.price });\n  show("Saved " + plant.name);\n}\n\nasync function removePlant(id) {\n  // Remove the plant with this id.\n}\n') },
      solution: { html: html, css: css, js: js(answer) },
      checks: [
        { id: 'saved', sel: '.goose-desk #message', op: 'text', run: [['type', '#name', 'Mint'], ['type', '#price', '3'], ['click', '#save']], eq: 'Saved Mint', expect: 'Saved Mint', label: 'A good plant is saved', why: 'After Plant.create, show the word Saved and the name.' },
        { id: 'water', sel: '.goose-desk #plants [data-name="Mint"] [data-field="water"]', op: 'text', eq: 'weekly', expect: 'weekly', label: 'Water is filled in', why: 'Add water to the schema with default: "weekly".' },
        { id: 'name', sel: '.goose-desk #message', op: 'text', run: [['type', '#name', ''], ['type', '#price', '5'], ['click', '#save']], eq: 'Please give the plant a name.', expect: 'Please give the plant a name.', label: 'No name: a clear message', why: 'Use required with your message in the schema, and show it in catch.' },
        { id: 'price', sel: '.goose-desk #message', op: 'text', run: [['type', '#name', 'Moss'], ['type', '#price', '0'], ['click', '#save']], eq: 'A plant costs at least 1 euro.', expect: 'A plant costs at least 1 euro.', label: 'Price 0: a clear message', why: 'Use min: [1, "…"] with exactly this message.' },
        { id: 'only', sel: '.goose-desk #plants li', op: 'count', n: 1, expect: '1 found', label: 'Refused plants are not saved', why: 'Only Mint may be in the database. The rules belong in the schema.' },
        { id: 'told', sel: '.goose-desk #message', op: 'text', run: [['type', '#name', 'Ivy'], ['type', '#price', '6'], ['click', '#save'], ['click', '#plants [data-name="Mint"] button']], eq: 'Removed Mint', expect: 'Removed Mint', label: 'Remove says what it did', why: 'findByIdAndDelete gives back the plant, so you can show its name.' },
        { id: 'gone', sel: '.goose-desk #plants [data-field="name"]', op: 'text', eq: 'Ivy', expect: 'Ivy', label: 'Only that plant is gone', why: 'Remove by id: Plant.findByIdAndDelete(id). Do not use deleteMany.' }
      ],
      visualReview: 'Run the preview and try to break the desk: no name, a price of 0, the word cheap. Does each message tell a visitor what to do?'
    }
  });
})();
