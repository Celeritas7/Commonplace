/* MongoDB: course section 26. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * The preview cannot reach a database, so script.js holds a small stand-in for the official Node driver.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="mongo-desk">\n  <h1>Practice MongoDB</h1>\n  <button type="button" id="run">node index.js</button>\n\n  <h2>Terminal</h2>\n  <div id="terminal"></div>\n  <h2>The collection plants</h2>\n  <ul id="docs"></ul>\n</main>';
  const css = '.mongo-desk button {\n  padding: 8px 12px;\n  border: 1px solid #1c6b4a;\n  border-radius: 6px;\n  background: #e9f6ef;\n  color: #14452f;\n  font-family: monospace;\n}\n\nh2 {\n  font-size: 18px;\n}\n\n#terminal {\n  min-height: 24px;\n  padding: 12px;\n  border-radius: 8px;\n  background: #17202b;\n  color: #e6edf3;\n  font-family: monospace;\n}\n\n#docs {\n  padding: 0;\n  list-style: none;\n}\n\n#docs li {\n  margin-bottom: 8px;\n  padding: 8px 12px;\n  border-left: 4px solid #1c6b4a;\n  background: #f3f8f5;\n  font-family: monospace;\n  overflow-wrap: anywhere;\n}';
  const js = body => String.raw`// ---- Your program: index.js ----
async function run(plants) {
` + body + String.raw`}

// ---- A stand-in for the MongoDB driver. Leave it as it is. ----
// Before each run, the collection holds the same three plants again.
const copy = (thing) => JSON.parse(JSON.stringify(thing));
const kind = (v) => v === null || v === undefined ? "none" : Array.isArray(v) ? "list" : typeof v;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isTest = (v) => kind(v) === "object" && Object.keys(v).some((key) => key[0] === "$");
const read = (doc, path) => path.split(".").reduce((part, name) => part === null || part === undefined ? undefined : part[name], doc);

function fits(doc, filter) {
  return Object.keys(filter).every((path) => {
    const want = filter[path];
    if (path === "$or") { return want.some((one) => fits(doc, one)); }
    if (path === "$and") { return want.every((one) => fits(doc, one)); }
    if (path[0] === "$") { throw new Error("unknown top level operator: " + path); }
    const have = read(doc, path);
    const any = (test) => test(have) || (Array.isArray(have) && have.some(test));
    const equal = (goal) => any((v) => same(v, goal)) || (goal === null && have === undefined);
    if (!isTest(want)) { return equal(want); }
    return Object.keys(want).every((sign) => {
      const goal = want[sign], less = (test) => any((v) => kind(v) === kind(goal) && test(v));
      const tests = {
        "$eq": () => equal(goal), "$ne": () => !equal(goal), "$in": () => goal.some(equal), "$nin": () => !goal.some(equal),
        "$gt": () => less((v) => v > goal), "$gte": () => less((v) => v >= goal), "$lt": () => less((v) => v < goal), "$lte": () => less((v) => v <= goal),
        "$exists": () => (have !== undefined) === Boolean(goal)
      };
      if (!tests[sign]) { throw new Error("unknown operator: " + sign); }
      return tests[sign]();
    });
  });
}
function change(doc, update) {
  Object.keys(update).forEach((sign) => Object.keys(update[sign]).forEach((path) => {
    const names = path.split("."), last = names.pop(), value = copy(update[sign][path]);
    const place = names.reduce((part, name) => part[name] === undefined ? (part[name] = {}) : part[name], doc);
    if (sign === "$set") { place[last] = value; }
    else if (sign === "$unset") { delete place[last]; }
    else if (sign === "$inc") { place[last] = (place[last] || 0) + value; }
    else if (sign === "$push") { place[last] = (place[last] || []).concat([value]); }
    else { throw new Error("Unknown modifier: " + sign); }
  }));
}
function makeCollection(docs) {
  let next = 0;
  const id = () => "6b2ffe00663fd5fa8454" + (0x8100 + next++).toString(16);
  const add = (doc) => { const own = Object.assign({}, doc._id === undefined ? { _id: id() } : {}, copy(doc)); if (docs.some((d) => same(d._id, own._id))) { throw new Error("E11000 duplicate key error collection: shop.plants index: _id_"); } docs.push(own); doc._id = own._id; return own._id; };
  const mustChange = (update) => { if (!update || !Object.keys(update).length || Object.keys(update).some((key) => key[0] !== "$")) { throw new Error("Update document requires atomic operators"); } };
  const update = (filter, how, all) => {
    mustChange(how);
    const hits = docs.filter((doc) => fits(doc, filter)).slice(0, all ? undefined : 1);
    const changed = hits.filter((doc) => { const old = copy(doc); change(doc, how); return !same(old, doc); });
    return { acknowledged: true, matchedCount: hits.length, modifiedCount: changed.length };
  };
  const remove = (filter, all) => {
    const hits = docs.filter((doc) => fits(doc, filter)).slice(0, all ? undefined : 1);
    hits.forEach((doc) => docs.splice(docs.indexOf(doc), 1));
    return { acknowledged: true, deletedCount: hits.length };
  };
  const rank = (v) => ({ none: 0, number: 1, string: 2, object: 3, list: 4, boolean: 5 })[kind(v)];
  const find = (filter = {}) => {
    let by = {}, most = Infinity;
    const cursor = {
      sort(how) { by = how; return cursor; },
      limit(n) { most = n; return cursor; },
      async toArray() {
        const order = (a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0);
        return copy(docs.filter((doc) => fits(doc, filter)).sort((a, b) => Object.keys(by).reduce((o, path) => o || by[path] * order(read(a, path), read(b, path)), 0)).slice(0, most));
      }
    };
    return cursor;
  };
  return {
    find,
    async insertOne(doc) { return { acknowledged: true, insertedId: add(doc) }; },
    async insertMany(list) { return { acknowledged: true, insertedCount: list.length, insertedIds: list.map(add) }; },
    async findOne(filter) { return (await find(filter).limit(1).toArray())[0] || null; },
    async countDocuments(filter = {}) { return docs.filter((doc) => fits(doc, filter)).length; },
    async updateOne(filter, how) { return update(filter, how, false); },
    async updateMany(filter, how) { return update(filter, how, true); },
    async deleteOne(filter = {}) { return remove(filter, false); },
    async deleteMany(filter = {}) { return remove(filter, true); }
  };
}
// console.log writes in the page as well as in the Console below it.
const say = console.log;
console.log = (...words) => {
  say(...words);
  const line = document.createElement("div");
  line.textContent = words.map((w) => typeof w === "string" ? w : JSON.stringify(w)).join(" ");
  document.querySelector("#terminal").append(line);
};
function showDocs(docs) {
  document.querySelector("#docs").replaceChildren(...docs.map((doc) => {
    const item = document.createElement("li");
    item.dataset.name = doc.name;
    Object.keys(doc).forEach((key) => {
      const field = document.createElement("div"), value = document.createElement("span");
      value.dataset.field = key;
      value.textContent = JSON.stringify(doc[key]);
      field.append(key + ": ", value);
      item.append(field);
    });
    return item;
  }));
}
async function start() {
  const docs = [];
  const plants = makeCollection(docs);
  document.querySelector("#terminal").replaceChildren();
  await plants.insertMany([
    { name: "Fern", price: 8, care: { light: "shade", water: "weekly" } },
    { name: "Rose", price: 12, care: { light: "sun", water: "daily" }, colours: ["red", "white"] },
    { name: "Cactus", price: 4, care: { light: "sun", water: "monthly" } }
  ]);
  try { await run(plants); }
  catch (error) { console.log("Error: " + error.message); }
  showDocs(docs);
}
document.querySelector("#run").addEventListener("click", start);
start();`;
  const answer = '  await plants.insertOne({ name: "Mint", price: 3 });\n  await plants.updateOne({ name: "Fern" }, { $set: { price: 9 } });\n  await plants.deleteOne({ name: "Cactus" });\n\n  const cheap = await plants.find({ price: { $lt: 10 } }).sort({ price: 1 }).toArray();\n  cheap.forEach((plant) => {\n    console.log(plant.name + ": " + plant.price + " euros");\n  });\n';

  window.WebStudioLessons.add('mongodb', {
    chapter: {
      file: 'js', track: 'server', name: 'MongoDB', short: 'MongoDB', marker: 'class="mongo-desk"', focus: 'plants.find({})',
      label: '20 / MONGODB', title: 'Store objects as they are.',
      sampleTitle: 'MongoDB: the plant shop again',
      objective: 'Keep data as documents: add, find, change and remove them from a Node program.',
      sourceNote: 'Follows the topic list of course Section 26. The model answer and the other examples were run with the real MongoDB 8.0 and its official Node driver. There is no separate study book for this section, so its transcript has not been reviewed. In the practice, a small stand-in plays the part of the driver and knows only the commands and signs of this lesson. The course types commands into MongoDB’s own shell; here they are in a Node program, where your site will need them.',
      sources: [
        { label: 'MongoDB · CRUD operations', url: 'https://www.mongodb.com/docs/manual/crud/' },
        { label: 'MongoDB · Node.js driver', url: 'https://www.mongodb.com/docs/drivers/node/current/' }
      ],
      taskTitle: 'Find the sunny ones.', taskText: 'In script.js, change find({}) to find({ "care.light": "sun" }). Run the preview and read the terminal.',
      challengeTitle: 'The same day, another database.', challengeText: 'Add, change, remove and list plants, this time as documents.',
      parts: [
        '<p>Your JavaScript is full of objects. With SQL you take them apart into columns, and put them together again later.</p>' +
        '<p><strong>MongoDB</strong> keeps them nearly as they are.</p>' +
        codeBlock('await plants.insertOne({\n  name: "Rose",\n  price: 12,\n  colours: ["red", "white"]\n});', 'index.js') +
        '<p>A list inside, or an object inside an object, is no problem. One plant may have <code>colours</code> while another has none.</p>' +
        principle('A document is an object that stays when the program stops.') +
        '<p>Here a small stand-in plays MongoDB, so you can practise in the page.</p>',

        '<p>The ideas are the same as in SQL. The names differ.</p>' +
        model([['Collection', 'All plants.<br>In SQL: a table'], ['Document', 'One plant.<br>In SQL: a row'], ['Field', 'One fact.<br>In SQL: a column']]) +
        '<p>Every document gets an <code>_id</code>. If you do not give one, MongoDB makes it. It looks like <code>6b2ffedb663fd5fa84548102</code>, and no other document has the same.</p>' +
        '<p>Your program talks to MongoDB through a package, the <strong>driver</strong>.</p>' +
        codeBlock('const { MongoClient } = require("mongodb");\nconst client = new MongoClient("mongodb://127.0.0.1:27017");\n\nawait client.connect();\nconst plants = client.db("shop").collection("plants");', 'index.js', false) +
        '<p>MongoDB is a server too. It listens at port 27017. In the practice, the connection is made for you, and <code>run</code> gets the collection.</p>',

        '<p>The four letters of CRUD again. All of them take time, so all of them need <code>await</code>.</p>' +
        codeBlock('await plants.insertOne({ name: "Mint", price: 3 });\n\nconst all = await plants.find({}).toArray();\n\nawait plants.updateOne({ name: "Fern" }, { $set: { price: 9 } });\n\nawait plants.deleteOne({ name: "Cactus" });', 'index.js') +
        '<p>The first object is a <strong>filter</strong>. It chooses documents, like <code>WHERE</code>. An empty one, <code>{}</code>, chooses all of them.</p>' +
        '<ul><li><code>{ name: "Fern" }</code>: the name is Fern.</li><li><code>{ price: { $lt: 10 } }</code>: the price is less than 10. There are also <code>$gt</code> for greater, and <code>$lte</code> and <code>$gte</code> with “or equal”.</li><li><code>{ "care.light": "sun" }</code>: a field inside another one. Mind the quotes.</li></ul>' +
        '<p><code>$set</code> changes only the fields you name. The rest of the document stays.</p>' +
        '<p><code>find</code> does not give a list at once. Add <code>.sort({ price: 1 })</code> if you like, where 1 is upwards and -1 is downwards, and end with <code>.toArray()</code>.</p>',

        '<p>This lesson has its own page. Your program is the function <code>run</code> at the top of <code>script.js</code>. Below the terminal you see the whole collection. Each run starts again with the same three plants.</p>' +
        task('Find the sunny ones.', 'Change <code>find({})</code> to <code>find({ "care.light": "sun" })</code> and run the preview. You should see Rose and Cactus.') +
        '<ol><li>Now ask for <code>{ price: { $gte: 8 } }</code>.</li><li>Then for <code>{ colours: "red" }</code>. The list only has to contain it.</li></ol>' +
        '<p>With MongoDB on your computer, you can also type commands into its shell, <code>mongosh</code>:</p>' +
        codeBlock('mongosh\nuse shop\ndb.plants.find({ price: { $lt: 10 } })', 'terminal', false),

        '<p>The fern has a name, a price and a care field.</p>' +
        codeBlock('await plants.updateOne({ name: "Fern" }, { price: 9 });', 'index.js', false) + '<p><strong>What happens?</strong></p>',

        '<h3>Forgetting toArray</h3>' + codeBlock('const all = await plants.find({});\nall.length   // undefined: this is a cursor, not a list', 'index.js', false) +
        '<h3>An empty filter with deleteMany</h3><p><code>deleteMany({})</code> removes every document. Try the same filter with <code>find</code> first.</p>' +
        '<h3>Spelling a field in two ways</h3><p>MongoDB does not check names or types unless you tell it to. If you write <code>Price</code> once and <code>price</code> later, you have two fields. The next chapter gives you a guard for this.</p>' +
        '<h3>Text for a number</h3><p>A form sends text. <code>"8"</code> and <code>8</code> are different values, and <code>{ $lt: 10 }</code> will not find <code>"8"</code>. Use <code>Number(…)</code> before you save.</p>' +
        '<h3>An open door</h3><p>A database that anyone on the internet can reach will be found and emptied. Give it a password, let only your server in, and keep the address with the password out of Git.</p>',

        '<p>Live the same day at the shop, now with documents.</p>' +
        task('The same day, another database', 'In <code>run</code>, add <code>Mint</code> for 3. Set the price of the fern to 9. Delete the cactus. Then log the plants under 10, cheapest first, one line each, such as <code>Mint: 3 euros</code>.', 'challenge') +
        hint('Give me a hint', '<p>You need <code>insertOne</code>, <code>updateOne</code> with <code>$set</code>, <code>deleteOne</code>, and then <code>find(…).sort(…).toArray()</code>. Put <code>await</code> before each.</p>') +
        hint('Show one possible answer', codeBlock('async function run(plants) {\n' + answer + '}', 'script.js', false)) +
        '<p>Compare this with your SQL. Which one reads better to you? Both are good tools. Tables suit data with a fixed shape and many links. Documents suit things that belong together and differ a little.</p>',

        '<ul><li>A collection holds documents, and a document is much like a JavaScript object.</li><li><code>insertOne</code>, <code>find</code>, <code>updateOne</code>, <code>deleteOne</code>: CRUD again, each with <code>await</code>.</li><li>A filter chooses. <code>$lt</code> and <code>$gt</code> compare.</li><li><code>$set</code> changes some fields and keeps the rest.</li><li>What belongs together may live in one document. What is shared gets its own collection, linked by <code>_id</code>.</li></ul>' +
        principle('Filter first, then the change. Try the filter with find.') +
        '<p>MongoDB takes whatever you give it. Next, you will add rules, so that a plant without a name never gets in.</p>'
      ],
      prediction: { options: ['The price becomes 9', 'The fern loses its other fields', 'An error, and nothing changes'], answer: 2, correct: 'Yes. updateOne wants a sign such as $set. MongoDB says “Update document requires atomic operators”.', wrong: 'Look for $set. updateOne does not work without a sign like that.' },
      quiz: [
        { q: 'What is a collection most like in SQL?', a: ['A row', 'A table', 'A command'], correct: 1, why: 'A collection holds many documents, as a table holds many rows.' },
        { q: 'Which filter finds plants that cost more than 20?', a: ['{ price: { $gt: 20 } }', '{ price > 20 }', '{ $gt: 20 }'], correct: 0, why: 'First the field, and then the comparison inside its own object.' },
        { q: 'What does find({}) choose?', a: ['Nothing', 'The first document', 'Every document'], correct: 2, why: 'An empty filter has no conditions, so everything fits.' },
        { q: 'What does { $set: { price: 9 } } do to the other fields?', a: ['It removes them', 'It leaves them as they are', 'It sets them to 9'], correct: 1, why: '$set touches only the fields you name.' },
        { q: 'Who gives a new document its _id?', a: ['MongoDB, if you do not', 'The browser', 'Nobody, it stays empty'], correct: 0, why: 'You may choose your own, but most programs let it be made.' }
      ]
    },

    drills: {
      match: { ask: 'What is it called in MongoDB?', choices: ['collection', 'document', 'field'],
        rows: [{ term: 'a table', answer: 0 }, { term: 'a row', answer: 1 }, { term: 'a column', answer: 2 }],
        why: 'The ideas are nearly the same. A document can also hold lists and other objects.' },
      drills: [
        { name: 'find-documents', title: 'Find documents',
          concept: 'Filter, sort, then <code>toArray()</code>.',
          d1: { kind: 'Fill the blank', ask: 'Get the songs shorter than 200 seconds, as a list.', code: 'const short = {{1}} songs\n  .find({ seconds: { {{2}}: 200 } })\n  .{{3}}();',
            blanks: [{ a: 'await', lures: ['async'] }, { a: '$lt', lures: ['$gt'] }, { a: 'toArray', lures: ['push'] }],
            why: '<code>$lt</code> is short for less than.' },
          d2: { kind: 'Spot the bug', ask: 'This logs undefined instead of the number of songs. Why?', code: 'const list = songs.find({});\nconsole.log(list.length);',
            options: ['songs is spelled wrong.', 'toArray and await are missing.', 'The filter may not be empty.'], answer: 1,
            why: '<code>find</code> gives a cursor. Write <code>await songs.find({}).toArray()</code>.' } },
        { name: 'change-with-set', title: 'Change with $set',
          concept: 'First <b>which</b> document, then <b>what</b> changes.',
          d1: { kind: 'Fill the blank', ask: 'Set the seconds of the song Rain to 180.', code: 'await songs.{{1}}(\n  { {{2}}: "Rain" },\n  { {{3}}: { seconds: 180 } }\n);',
            blanks: [{ a: 'updateOne', lures: ['insertOne'] }, { a: 'name', lures: ['Rain'] }, { a: '$set', lures: ['$lt'] }],
            why: 'The filter chooses the song. <code>$set</code> changes one field and keeps the others.' },
          d2: { kind: 'Spot the bug', ask: 'The error says “requires atomic operators”. What is missing?', code: 'await songs.updateOne({ name: "Rain" }, { seconds: 180 });',
            options: ['A semicolon', 'An _id', '$set around the change'], answer: 2,
            why: 'Write <code>{ $set: { seconds: 180 } }</code>.' } },
        { name: 'add-and-remove', title: 'Add and remove',
          concept: '<b>One</b> or <b>Many</b>: the name says how many.',
          d1: { kind: 'Fill the blank', ask: 'Add one song. Then remove all songs without a singer.', code: 'await songs.{{1}}({ name: "Snow" });\nawait songs.{{2}}({ singer: { $exists: false } });',
            blanks: [{ a: 'insertOne', lures: ['updateOne'] }, { a: 'deleteMany', lures: ['deleteOne'] }],
            why: '<code>deleteOne</code> would stop after the first. Note that Snow has no singer either, so it goes too.' },
          d2: { kind: 'Spot the bug', ask: 'After this, the collection is empty. Why?', code: 'await songs.deleteMany({});',
            options: ['An empty filter fits every document.', 'deleteMany always empties it.', 'await waited too long.'], answer: 0,
            why: 'Put a condition in the filter, and try it with <code>find</code> first.' } }
      ]
    },

    exercise: {
      id: 'mongodb-plant-shop', title: 'The same day, another database',
      goal: 'In script.js, write the function run. Add Mint for 3. Set the price of Fern to 9 and keep its other fields. Delete Cactus. Then log the plants under 10, cheapest first, such as Mint: 3 euros.',
      hints: [
        'Add with await plants.insertOne({ name: "Mint", price: 3 }); and remove with await plants.deleteOne({ name: "Cactus" });',
        'Change with await plants.updateOne({ name: "Fern" }, { $set: { price: 9 } });',
        'The list is await plants.find({ price: { $lt: 10 } }).sort({ price: 1 }).toArray(); then use forEach and console.log.'
      ],
      starter: { html: html, css: css, js: js('  const all = await plants.find({}).toArray();\n  all.forEach((plant) => {\n    console.log(plant.name);\n  });\n') },
      solution: { html: html, css: css, js: js(answer) },
      checks: [
        { id: 'added', sel: '.mongo-desk #docs [data-name="Mint"] [data-field="price"]', op: 'text', run: [['click', '#run']], eq: '3', expect: '3', label: 'Mint is in the collection for 3', why: 'Use insertOne with a name and a price. The price is a number, without quotes.' },
        { id: 'changed', sel: '.mongo-desk #docs [data-name="Fern"] [data-field="price"]', op: 'text', eq: '9', expect: '9', label: 'The fern costs 9', why: 'Use updateOne with the filter { name: "Fern" } and $set.' },
        { id: 'kept', sel: '.mongo-desk #docs [data-name="Fern"] [data-field="care"]', op: 'text', eq: '{"light":"shade","water":"weekly"}', expect: '{"light":"shade","water":"weekly"}', label: 'The fern keeps its other fields', why: 'Change the fern with $set. Do not delete it and add a new one.' },
        { id: 'removed', sel: '.mongo-desk #docs [data-name="Cactus"]', op: 'count', n: 0, expect: '0 found', label: 'The cactus is gone', why: 'Use deleteOne with the filter { name: "Cactus" }.' },
        { id: 'rest', sel: '.mongo-desk #docs li', op: 'count', n: 3, expect: '3 found', label: 'Three plants are left', why: 'Fern, Rose and Mint. If there are fewer, a filter was too wide.' },
        { id: 'list', sel: '.mongo-desk #terminal', op: 'text', eq: 'Mint: 3 eurosFern: 9 euros', expect: 'Mint: 3 euros, then Fern: 9 euros', label: 'Cheap plants, cheapest first, and nothing else', why: 'Filter with $lt: 10, sort with { price: 1 }, and end with toArray(). Do this after your changes, and log only these lines.' }
      ],
      visualReview: 'Run the preview and compare the terminal with the collection below it. Do they tell the same story?'
    }
  });
})();
