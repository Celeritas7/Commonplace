/* Databases and SQL: course section 25. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * The preview cannot open a real database, so script.js holds a small stand-in that reads the SQL of this lesson.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = sql => '<main class="sql-desk">\n  <h1>Practice database</h1>\n\n  <!-- This is the file shop.sql. Change what is between the two textarea tags. -->\n  <textarea id="sql" hidden>\n' + sql + '</textarea>\n\n  <h2>Answers</h2>\n  <div id="results"></div>\n  <h2>The tables afterwards</h2>\n  <div id="tables"></div>\n</main>';
  const css = 'h2 {\n  font-size: 18px;\n}\n\ntable {\n  margin-bottom: 14px;\n  border-collapse: collapse;\n}\n\ncaption {\n  text-align: left;\n  font-weight: bold;\n}\n\nth, td {\n  padding: 4px 10px;\n  border: 1px solid #9ab0bf;\n  text-align: left;\n}\n\nth {\n  background: #e8f1f6;\n}\n\n.problem {\n  color: #a3261b;\n  font-weight: bold;\n}';
  const make = `CREATE TABLE plants (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  price INTEGER
);
INSERT INTO plants (id, name, price)
VALUES (1, 'Fern', 8), (2, 'Rose', 12), (3, 'Cactus', 4);

CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  customer TEXT NOT NULL,
  plant_id INTEGER REFERENCES plants(id)
);
INSERT INTO orders (id, customer, plant_id)
VALUES (1, 'Mina', 2), (2, 'Omar', 1);
`;
  const js = String.raw`// ---- A small stand-in for a database. You do not need to change this file. ----
// It starts empty at every run, reads shop.sql from top to bottom, and stops at the first mistake.
function runSql(text) {
  const tables = {}, results = [];
  const words = text.replace(/--[^\n]*/g, " ").match(/'(?:[^']|'')*'|"[^"]*"|\d+(?:\.\d+)?|[A-Za-z_]\w*|<=|>=|<>|!=|\S/g) || [];
  let at = 0;
  const upper = (word) => word === undefined ? "" : word.toUpperCase();
  const fail = (message) => { throw new Error(message); };
  const near = () => fail(at < words.length ? "near " + words[at] + ": syntax error" : "incomplete input. Is something missing at the end?");
  const take = (...list) => list.every((word, i) => upper(words[at + i]) === word) ? (at += list.length, true) : false;
  const need = (...list) => { list.forEach((word) => { if (!take(word)) { near(); } }); };
  const RESERVED = /^(SELECT|FROM|WHERE|ORDER|BY|LIMIT|JOIN|INNER|ON|AND|OR|NOT|SET|VALUES|INTO|TABLE|AS|NULL|IS|LIKE|CREATE|INSERT|UPDATE|DELETE|ALTER|DROP|ADD|PRIMARY|FOREIGN|REFERENCES|DEFAULT|UNIQUE)$/;
  function name() {
    const word = words[at] || "";
    if (/^"/.test(word)) { at++; return word.slice(1, -1); }
    if (!/^[A-Za-z_]/.test(word) || RESERVED.test(upper(word))) { near(); }
    at++; return word;
  }
  const list = (one) => { const all = [one()]; while (take(",")) { all.push(one()); } return all; };
  const open = (id) => Object.hasOwn(tables, id.toLowerCase()) ? tables[id.toLowerCase()] : fail("no such table: " + id);
  const column = (table, id) => table.columns.find((c) => c.name.toLowerCase() === id.toLowerCase());

  // Expressions, such as price < 10 AND name = 'Fern'. Each becomes a function of the current rows.
  function value() {
    const word = words[at];
    if (take("(")) { const inside = either(); need(")"); return inside; }
    if (take("NULL")) { return () => null; }
    if (take("-")) { const number = value(); return (rows) => -number(rows); }
    if (/^'./.test(word || "")) { at++; const string = word.slice(1, -1).replace(/''/g, "'"); return () => string; }
    if (/^\d/.test(word || "")) { at++; return () => Number(word); }
    if (upper(word) === "COUNT" && words[at + 1] === "(") { at += 2; need("*", ")"); const count = () => null; count.count = true; count.label = "COUNT(*)"; return count; }
    let id = name(), owner = "";
    if (take(".")) { owner = id; id = name(); }
    const find = (rows) => {
      const hits = rows.filter((r) => (!owner || r.as === owner.toLowerCase()) && column(r.table, id));
      if (!hits.length) { fail("no such column: " + (owner ? owner + "." : "") + id + (word[0] === '"' ? ". Text needs single quotes" : "")); }
      if (hits.length > 1) { fail("ambiguous column name: " + id); }
      return hits[0].row[column(hits[0].table, id).name];
    };
    find.label = id;
    return find;
  }
  const chain = (below, signs, work) => () => {
    let left = below();
    for (;;) {
      const sign = signs.find((s) => take(s));
      if (!sign) { return left; }
      const a = left, b = below();
      left = (rows) => work(sign, a(rows), b(rows));
    }
  };
  const rank = (v) => v === null ? 0 : typeof v === "number" ? 1 : 2;
  const order = (a, b) => rank(a) !== rank(b) ? rank(a) - rank(b) : a < b ? -1 : a > b ? 1 : 0;
  const times = chain(value, ["*", "/"], (s, a, b) => a === null || b === null ? null : s === "*" ? a * b : b === 0 ? null : Number.isInteger(a) && Number.isInteger(b) ? Math.trunc(a / b) : a / b);
  const plus = chain(times, ["+", "-"], (s, a, b) => a === null || b === null ? null : s === "+" ? Number(a) + Number(b) : a - b);
  function compare() {
    const left = plus();
    if (take("IS")) { const not = take("NOT"); need("NULL"); return (rows) => (left(rows) === null) !== not; }
    const not = take("NOT");
    if (take("LIKE")) {
      const pattern = plus();
      return (rows) => {
        const a = left(rows), p = pattern(rows);
        if (a === null || p === null) { return null; }
        const shape = String(p).replace(/[.*+?^{}()|[\]\\$]/g, "\\$&").replace(/%/g, "[^]*").replace(/_/g, "[^]");
        return new RegExp("^" + shape + "$", "i").test(String(a)) !== not;
      };
    }
    if (not) { near(); }
    const sign = ["=", "<>", "!=", "<=", ">=", "<", ">"].find((s) => take(s));
    if (!sign) { return left; }
    const right = plus();
    return (rows) => {
      const a = left(rows), b = right(rows);
      if (a === null || b === null) { return null; }
      const o = order(a, b);
      return { "=": o === 0, "<>": o !== 0, "!=": o !== 0, "<": o < 0, ">": o > 0, "<=": o <= 0, ">=": o >= 0 }[sign];
    };
  }
  const nope = () => { if (take("NOT")) { const test = nope(); return (rows) => { const v = test(rows); return v === null ? null : !v; }; } return compare(); };
  const both = chain(nope, ["AND"], (s, a, b) => a && b);
  const either = chain(both, ["OR"], (s, a, b) => a || b);
  const where = () => take("WHERE") ? either() : () => true;

  function columnRules() {
    const c = { name: name(), type: "", need: false, unique: false, standard: null, link: null };
    while (/^[A-Za-z]/.test(words[at] || "") && !RESERVED.test(upper(words[at]))) { c.type += upper(words[at++]) + " "; }
    c.type = c.type.trim();
    if (take("(")) { while (at < words.length && !take(")")) { at++; } }
    for (;;) {
      if (take("PRIMARY", "KEY")) { c.key = c.unique = true; }
      else if (take("NOT", "NULL")) { c.need = true; }
      else if (take("UNIQUE")) { c.unique = true; }
      else if (take("DEFAULT")) { c.standard = value()([]); }
      else if (take("REFERENCES")) { c.link = link(); }
      else { return c; }
    }
  }
  const link = () => { const table = name(); need("("); const id = name(); need(")"); return { table, id }; };
  const tidy = (c, v) => typeof v === "string" && /INT|REAL|NUM|DEC|FLOA|DOUB|MONEY/.test(c.type) && v.trim() !== "" && !isNaN(v) ? Number(v) : v;
  function check(table) {                     // the rules of the table, after every change
    table.columns.forEach((c) => {
      const all = table.rows.map((row) => row[c.name]);
      if (c.need && all.includes(null)) { fail("NOT NULL constraint failed: " + table.name + "." + c.name); }
      const real = all.filter((v) => v !== null);
      if (c.unique && new Set(real).size < real.length) { fail("UNIQUE constraint failed: " + table.name + "." + c.name); }
    });
    Object.values(tables).forEach((t) => t.columns.filter((c) => c.link).forEach((c) => {
      const goal = open(c.link.table), id = column(goal, c.link.id).name;
      if (t.rows.some((row) => row[c.name] !== null && !goal.rows.some((g) => g[id] === row[c.name]))) { fail("FOREIGN KEY constraint failed"); }
    }));
  }
  const done = (count, word) => results.push({ note: count + (count === 1 ? " row " : " rows ") + word });

  function statement() {
    if (take("CREATE", "TABLE")) {
      const id = name(), columns = [];
      if (Object.hasOwn(tables, id.toLowerCase())) { fail("table " + id + " already exists"); }
      need("(");
      list(() => {
        if (take("FOREIGN", "KEY")) { need("("); const from = name(); need(")", "REFERENCES"); columns.find((c) => c.name === from).link = link(); }
        else if (take("PRIMARY", "KEY")) { need("("); const from = name(); need(")"); const c = columns.find((x) => x.name === from); c.key = c.unique = true; }
        else { columns.push(columnRules()); }
      });
      need(")");
      tables[id.toLowerCase()] = { name: id, columns, rows: [] };
      results.push({ note: "Table " + id + " made" });
    }
    else if (take("ALTER", "TABLE")) {
      const table = open(name()); need("ADD"); take("COLUMN");
      const c = columnRules();
      if (column(table, c.name)) { fail("duplicate column name: " + c.name); }
      table.columns.push(c); table.rows.forEach((row) => { row[c.name] = c.standard; });
      results.push({ note: "Column " + c.name + " added" });
    }
    else if (take("DROP", "TABLE")) { const id = name(); open(id); delete tables[id.toLowerCase()]; results.push({ note: "Table " + id + " removed" }); }
    else if (take("INSERT", "INTO")) {
      const table = open(name());
      let into = table.columns;
      if (take("(")) { into = list(name).map((id) => column(table, id) || fail("table " + table.name + " has no column named " + id)); need(")"); }
      need("VALUES");
      const rows = list(() => { need("("); const values = list(either).map((v) => v([])); need(")"); return values; });
      rows.forEach((values) => {
        if (values.length !== into.length) { fail(values.length + " values for " + into.length + " columns"); }
        const row = {};
        table.columns.forEach((c) => { const i = into.indexOf(c); row[c.name] = i < 0 ? c.standard : tidy(c, values[i]); });
        const key = table.columns.find((c) => c.key && c.type === "INTEGER");
        if (key && row[key.name] === null) { row[key.name] = Math.max(0, ...table.rows.map((r) => r[key.name])) + 1; }
        table.rows.push(row);
      });
      check(table); done(rows.length, "added");
    }
    else if (take("UPDATE")) {
      const table = open(name()); need("SET");
      const sets = list(() => { const id = name(); need("="); return { c: column(table, id) || fail("no such column: " + id), v: either() }; });
      const test = where(), hits = table.rows.filter((row) => test([{ as: table.name.toLowerCase(), table, row }]));
      hits.forEach((row) => { const old = [{ as: table.name.toLowerCase(), table, row: Object.assign({}, row) }]; sets.forEach((s) => { row[s.c.name] = tidy(s.c, s.v(old)); }); });
      check(table); done(hits.length, "changed");
    }
    else if (take("DELETE", "FROM")) {
      const table = open(name()), test = where(), before = table.rows.length;
      table.rows = table.rows.filter((row) => !test([{ as: table.name.toLowerCase(), table, row }]));
      check(table); done(before - table.rows.length, "deleted");
    }
    else if (take("SELECT")) { select(); }
    else { near(); }
  }
  function select() {
    const picks = list(() => {
      if (take("*")) { return null; }
      const get = either(), start = get.label;
      return { get, label: take("AS") ? name() : start || "value" };
    });
    need("FROM");
    const source = () => { const table = open(name()); const as = take("AS") || (/^[A-Za-z_]/.test(words[at] || "") && !RESERVED.test(upper(words[at]))) ? name() : table.name; return { table, as: as.toLowerCase() }; };
    const from = [source()];
    let lines = from[0].table.rows.map((row) => [{ as: from[0].as, table: from[0].table, row }]);
    while (take("JOIN") || take("INNER", "JOIN")) {
      const next = source(); need("ON"); const test = either(); from.push(next);
      lines = lines.flatMap((line) => next.table.rows.map((row) => line.concat({ as: next.as, table: next.table, row })).filter((l) => test(l)));
    }
    const test = where(); lines = lines.filter((line) => test(line));
    if (take("ORDER", "BY")) {
      const keys = list(() => { const get = either(); return { get, way: take("DESC") ? -1 : (take("ASC"), 1) }; });
      lines = lines.map((line) => ({ line, by: keys.map((k) => k.get(line)) })).sort((a, b) => keys.reduce((o, k, i) => o || k.way * order(a.by[i], b.by[i]), 0)).map((x) => x.line);
    }
    if (take("LIMIT")) { lines = lines.slice(0, value()([])); }
    const columns = picks.flatMap((p) => p || from.flatMap((f) => f.table.columns.map((c) => ({ label: c.name, get: (l) => l.find((r) => r.as === f.as).row[c.name] }))));
    const show = (v) => typeof v === "boolean" ? Number(v) : v;
    const rows = columns.some((c) => c.get.count) ? [columns.map((c) => c.get.count ? lines.length : lines.length ? show(c.get(lines[0])) : null)] : lines.map((line) => columns.map((c) => show(c.get(line))));
    results.push({ columns: columns.map((c) => c.label), rows });
  }

  try {
    while (at < words.length) {
      if (take(";")) { continue; }
      const before = results.length, kept = JSON.stringify(Object.values(tables).map((t) => t.rows));
      try { statement(); if (at < words.length && words[at] !== ";") { near(); } }
      catch (error) { JSON.parse(kept).forEach((rows, i) => { Object.values(tables)[i].rows = rows; }); results.length = before; throw error; }
    }
  } catch (error) { results.push({ problem: error.message }); }
  return { tables, results };
}

function draw(place, columns, rows, title) {
  const table = document.createElement("table");
  if (title) { table.createCaption().textContent = title; table.dataset.table = title; } else { table.dataset.columns = columns.join(","); }
  const head = table.createTHead().insertRow();
  columns.forEach((text) => { const th = document.createElement("th"); th.textContent = text; head.append(th); });
  const body = table.createTBody();
  rows.forEach((row) => {
    const line = body.insertRow(); line.dataset.key = row[0];
    row.forEach((v, i) => { const cell = line.insertCell(); cell.textContent = v === null ? "NULL" : v; cell.dataset.column = columns[i]; });
  });
  place.append(table);
}
const { tables, results } = runSql(document.querySelector("#sql").value);
results.forEach((r) => {
  const place = document.querySelector("#results");
  if (r.columns) { draw(place, r.columns, r.rows); return; }
  const line = document.createElement("p");
  line.textContent = r.note || "Error: " + r.problem;
  if (r.problem) { line.className = "problem"; }
  place.append(line);
});
Object.values(tables).forEach((t) => draw(document.querySelector("#tables"), t.columns.map((c) => c.name), t.rows.map((row) => t.columns.map((c) => row[c.name])), t.name));`;
  const answer = `
INSERT INTO plants (id, name, price)
VALUES (4, 'Mint', 3);

UPDATE plants SET price = 9 WHERE id = 1;

DELETE FROM plants WHERE id = 3;

SELECT name, price FROM plants
WHERE price < 10
ORDER BY price;

SELECT orders.customer, plants.name
FROM orders
JOIN plants ON orders.plant_id = plants.id;
`;

  window.WebStudioLessons.add('sql', {
    chapter: {
      file: 'html', track: 'server', name: 'SQL', short: 'SQL', marker: 'class="sql-desk"', focus: 'SELECT * FROM plants',
      label: '19 / SQL', title: 'Give your site a memory.',
      sampleTitle: 'SQL: a plant shop',
      objective: 'Keep data in tables: add rows, find them, change them, remove them, and join two tables.',
      sourceNote: 'Follows the topic list of course Section 25 and was checked against SQLite’s own documentation. The model answer was also run with the real SQLite 3.53. There is no separate study book for this section, so its transcript has not been reviewed. In the practice, a small stand-in plays the part of the database and knows only the commands of this lesson. Commonplace also has a full SQL course, on its own shelf, if you want more.',
      sources: [
        { label: 'SQLite · SQL as understood by SQLite', url: 'https://www.sqlite.org/lang.html' },
        { label: 'SQLite · Foreign key support', url: 'https://www.sqlite.org/foreignkeys.html' }
      ],
      taskTitle: 'Ask for less.', taskText: 'In index.html, change SELECT * FROM plants to SELECT name FROM plants WHERE price > 5. Run the preview and read the answer.',
      challengeTitle: 'A day at the shop.', challengeText: 'Add a plant, change a price, remove a plant, list the cheap ones, and see who ordered what.',
      parts: [
        '<p>Your Express server keeps a list in a variable. Then it restarts, and the list is gone.</p>' +
        '<p>A <strong>database</strong> is a program that keeps data safely on disk and finds it again quickly. You ask it for things in a language of its own. The best known one is <strong>SQL</strong>.</p>' +
        codeBlock("SELECT name, price FROM plants WHERE price < 10;", 'shop.sql') +
        '<p>Read it aloud. It is nearly English: show me the name and price of the plants that cost less than 10.</p>' +
        principle('You say what you want. The database works out how to find it.') +
        '<p>Here a small stand-in plays the database, so you can practise in the page.</p>',

        '<p>An SQL database keeps data in <strong>tables</strong>. A table is like a sheet with fixed columns.</p>' +
        model([['Table', 'One kind of thing:<br>plants'], ['Row', 'One of them:<br>1, Fern, 8'], ['Column', 'One fact about each:<br>price']]) +
        codeBlock("CREATE TABLE plants (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL,\n  price INTEGER\n);", 'shop.sql', false) +
        '<ul><li>Each column has a name and a type.</li><li><code>PRIMARY KEY</code> is the number that tells rows apart. No two rows may share it.</li><li><code>NOT NULL</code> means: this may not be left out. <code>NULL</code> is how SQL says “nothing here”.</li></ul>' +
        '<p>Every app does four things with its data: create, read, update, delete. Together they are called <strong>CRUD</strong>.</p>' +
        '<p>Other databases keep data in another shape. They are often called NoSQL, and the next chapter shows one.</p>',

        '<p>One command for each letter of CRUD.</p>' +
        codeBlock("INSERT INTO plants (id, name, price)\nVALUES (4, 'Mint', 3);\n\nSELECT * FROM plants;\n\nUPDATE plants SET price = 9 WHERE id = 1;\n\nDELETE FROM plants WHERE id = 3;", 'shop.sql') +
        '<p>Text goes in <strong>single</strong> quotes. The star means all columns. Every command ends with a semicolon.</p>' +
        '<p><code>WHERE</code> chooses the rows. Join tests with <code>AND</code> and <code>OR</code>. <code>ORDER BY price</code> sorts, and <code>ORDER BY price DESC</code> starts with the highest.</p>' +
        '<p>Now a second table. An order does not copy the plant. It keeps the plant’s number.</p>' +
        codeBlock("CREATE TABLE orders (\n  id INTEGER PRIMARY KEY,\n  customer TEXT NOT NULL,\n  plant_id INTEGER REFERENCES plants(id)\n);", 'shop.sql', false) +
        '<p>Such a number is a <strong>foreign key</strong>. To read both tables together, <strong>join</strong> them where the numbers match.</p>' +
        codeBlock("SELECT orders.customer, plants.name\nFROM orders\nJOIN plants ON orders.plant_id = plants.id;", 'shop.sql', false),

        '<p>This lesson has its own page. The file <code>shop.sql</code> stands in <code>index.html</code>, between the two <code>textarea</code> tags. Every run starts with an empty database and does all commands from the top.</p>' +
        task('Ask for less.', 'Change <code>SELECT * FROM plants;</code> to <code>SELECT name FROM plants WHERE price &gt; 5;</code> and run the preview. You should see Fern and Rose.') +
        '<ol><li>Add <code>ORDER BY name DESC</code> before the semicolon.</li><li>Then ask for <code>COUNT(*)</code> in place of <code>name</code>.</li></ol>' +
        '<p>To try a real one, SQLite is the simplest. It keeps a whole database in one file.</p>' +
        codeBlock("sqlite3 shop.db < shop.sql", 'terminal', false) +
        '<p>Big sites often use PostgreSQL or MySQL. The commands in this lesson are nearly the same there.</p>',

        '<p>The table has three plants: Fern for 8, Rose for 12 and Cactus for 4.</p>' +
        codeBlock("UPDATE plants SET price = 9;", 'shop.sql', false) + '<p><strong>What happens?</strong></p>',

        '<h3>Forgetting WHERE</h3>' + codeBlock("DELETE FROM plants;", 'shop.sql', false) +
        '<p>That empties the table, and there is no undo. Write the <code>WHERE</code> first as a <code>SELECT</code>, look at the rows, and only then delete them.</p>' +
        '<h3>Double quotes around text</h3><p>In SQL, double quotes are for names of columns. Text needs single quotes: <code>\'Fern\'</code>. SQLite may let the wrong ones pass, but PostgreSQL does not.</p>' +
        '<h3>Comparing with NULL</h3><p><code>price = NULL</code> is never true. Write <code>price IS NULL</code>.</p>' +
        '<h3>Copying instead of linking</h3><p>If each order holds the name and price of its plant, one change means editing many rows. Keep each fact in one place.</p>' +
        '<h3>Gluing a visitor’s words into a command</h3>' + codeBlock("// dangerous\ndb.query(\"SELECT * FROM users WHERE name = '\" + name + \"'\");\n\n// safe\ndb.query(\"SELECT * FROM users WHERE name = $1\", [name]);", 'index.js', false) +
        '<p>Someone could type a piece of SQL as their name, and your database would obey it. This attack is called <strong>SQL injection</strong>. Always send the values apart from the command. The sign for the gap is <code>$1</code> in some packages and <code>?</code> in others.</p>',

        '<p>Work through one day at the shop. Write your commands below the ones that are there.</p>' +
        task('A day at the shop', 'Add plant 4, <code>Mint</code>, for 3. Change the price of the fern, plant 1, to 9. Delete the cactus, plant 3. Then show <code>name</code> and <code>price</code> of the plants under 10, cheapest first. Last, show each <code>customer</code> with the <code>name</code> of their plant.', 'challenge') +
        hint('Give me a hint', '<p>Five commands: <code>INSERT</code>, <code>UPDATE</code>, <code>DELETE</code>, and two times <code>SELECT</code>. The second and third need <code>WHERE id = …</code>.</p>') +
        hint('Show one possible answer', codeBlock(answer.trim(), 'index.html', false)) +
        '<p>Now try to delete the rose. An order still points to it, so the database refuses. It guards your data for you.</p>',

        '<ul><li>A table has columns with a type, and rows with a primary key.</li><li><code>INSERT</code>, <code>SELECT</code>, <code>UPDATE</code>, <code>DELETE</code>: the four letters of CRUD.</li><li><code>WHERE</code> chooses rows. Without it, a change hits them all.</li><li>A foreign key links two tables, and <code>JOIN … ON</code> reads them together.</li><li>Send a visitor’s words apart from the command.</li></ul>' +
        principle('Look with SELECT before you change with UPDATE or DELETE.') +
        '<p>Next is a database without tables. It keeps objects, much like the ones in your JavaScript.</p>'
      ],
      prediction: { options: ['Only Fern costs 9', 'All three cost 9', 'An error: WHERE is missing'], answer: 1, correct: 'Yes. Without WHERE, the change is for every row, and nobody warns you.', wrong: 'Which rows did the command choose?' },
      quiz: [
        { q: 'What is one row of a table?', a: ['One thing, such as one plant', 'One kind of fact, such as the price', 'The whole table'], correct: 0, why: 'A column is one kind of fact. A row holds all the facts about one thing.' },
        { q: 'Which command finds plants with the name Rose?', a: ['SELECT * FROM plants IF name = Rose;', 'FIND plants Rose;', "SELECT * FROM plants WHERE name = 'Rose';"], correct: 2, why: 'WHERE chooses the rows, and text has single quotes.' },
        { q: 'What does DELETE FROM orders; do?', a: ['It removes the last order', 'It removes every order', 'It asks which one'], correct: 1, why: 'There is no WHERE, so every row goes. The empty table stays.' },
        { q: 'What is a foreign key?', a: ['A column that points to a row in another table', 'A password', 'A key in another language'], correct: 0, why: 'orders.plant_id holds the id of a plant.' },
        { q: 'How do you put a visitor’s words into a command?', a: ['Join them with +', 'Only after midnight', 'Send them apart, in place of $1 or ?'], correct: 2, why: 'Then they can only ever be a value, never a command.' }
      ]
    },

    drills: {
      match: { ask: 'Which command does it?', choices: ['SELECT', 'UPDATE', 'INSERT'],
        rows: [{ term: 'show all plants', answer: 0 }, { term: 'a new price', answer: 1 }, { term: 'a new plant', answer: 2 }],
        why: 'SELECT reads, UPDATE changes rows that exist, and INSERT adds a row.' },
      drills: [
        { name: 'choose-rows', title: 'Choose the rows',
          concept: '<code>WHERE</code> chooses, <code>ORDER BY</code> sorts.',
          d1: { kind: 'Fill the blank', ask: 'Show books with fewer than 100 pages, shortest first.', code: '{{1}} title FROM books\n{{2}} pages < 100\n{{3}} pages;',
            blanks: [{ a: 'SELECT', lures: ['SHOW'] }, { a: 'WHERE', lures: ['IF'] }, { a: 'ORDER BY', lures: ['SORT'] }],
            why: 'The order of the parts is fixed: SELECT, FROM, WHERE, ORDER BY.' },
          d2: { kind: 'Spot the bug', ask: 'The database says there is no column named Owl. Why?', code: 'SELECT * FROM books WHERE title = "Owl";',
            options: ['The star hides it.', 'The table is empty.', 'Text needs single quotes.'], answer: 2,
            why: 'Double quotes mean a column. Write <code>\'Owl\'</code>.' } },
        { name: 'change-one-row', title: 'Change one row',
          concept: 'Name the row with its <b>id</b>.',
          d1: { kind: 'Fill the blank', ask: 'Set the pages of book 7 to 210.', code: '{{1}} books {{2}} pages = 210 WHERE {{3}} = 7;',
            blanks: [{ a: 'UPDATE', lures: ['CHANGE'] }, { a: 'SET', lures: ['TO'] }, { a: 'id', lures: ['pages'] }],
            why: 'The id belongs to one row only, so nothing else changes.' },
          d2: { kind: 'Spot the bug', ask: 'After this, every user is called Ana. Why?', code: "UPDATE users SET name = 'Ana';",
            options: ['There is no WHERE.', 'Ana is in quotes.', 'UPDATE makes copies.'], answer: 0,
            why: 'Add <code>WHERE id = …</code> for the one you mean.' } },
        { name: 'join-two-tables', title: 'Join two tables',
          concept: 'Join where the <b>foreign key</b> meets the <b>id</b>.',
          d1: { kind: 'Fill the blank', ask: 'Show each loan with the title of its book.', code: 'SELECT loans.reader, books.title\nFROM loans\n{{1}} books {{2}} loans.book_id = books.{{3}};',
            blanks: [{ a: 'JOIN', lures: ['WITH'] }, { a: 'ON', lures: ['AT'] }, { a: 'id', lures: ['title'] }],
            why: 'The loan holds the number of the book, so that number must be equal to the book’s id.' },
          d2: { kind: 'Spot the bug', ask: 'Each loan appears with the wrong book. Why?', code: 'SELECT loans.reader, books.title\nFROM loans\nJOIN books ON loans.id = books.id;',
            options: ['It should start with books.', 'It compares the loan’s own number, not book_id.', 'title is not allowed here.'], answer: 1,
            why: 'Loan 1 is not always for book 1. Use <code>loans.book_id = books.id</code>.' } }
      ]
    },

    exercise: {
      id: 'sql-plant-shop', title: 'A day at the shop',
      goal: 'In index.html, write commands between the textarea tags, below the ones that are there. Add plant 4, Mint, for 3. Change the price of plant 1 to 9. Delete plant 3. Show name and price of the plants under 10, cheapest first. Then show each customer with the name of their plant.',
      hints: [
        "Add: INSERT INTO plants (id, name, price) VALUES (4, 'Mint', 3); Change: UPDATE plants SET price = 9 WHERE id = 1; Remove: DELETE FROM plants WHERE id = 3;",
        'The list is SELECT name, price FROM plants WHERE price < 10 ORDER BY price;',
        'Both tables: SELECT orders.customer, plants.name FROM orders JOIN plants ON orders.plant_id = plants.id;'
      ],
      starter: { html: html(make + '\nSELECT * FROM plants;\n\n-- Write your commands here.\n'), css: css, js: js },
      solution: { html: html(make + answer), css: css, js: js },
      checks: [
        { id: 'added', sel: '.sql-desk #tables [data-table="plants"] [data-key="4"] [data-column="name"]', op: 'text', eq: 'Mint', expect: 'Mint', label: 'Mint is in the table as number 4', why: "INSERT INTO plants (id, name, price) VALUES (4, 'Mint', 3); needs its semicolon." },
        { id: 'changed', sel: '.sql-desk #tables [data-table="plants"] [data-key="1"] [data-column="price"]', op: 'text', eq: '9', expect: '9', label: 'The fern costs 9', why: 'Use UPDATE plants SET price = 9, and choose the row with WHERE id = 1.' },
        { id: 'others', sel: '.sql-desk #tables [data-table="plants"] [data-key="2"] [data-column="price"]', op: 'text', eq: '12', expect: '12', label: 'The rose still costs 12', why: 'If the rose changed too, the UPDATE has no WHERE.' },
        { id: 'removed', sel: '.sql-desk #tables [data-table="plants"] tbody tr', op: 'count', n: 3, expect: '3 found', label: 'The cactus is gone, and three plants are left', why: 'Use DELETE FROM plants WHERE id = 3;' },
        { id: 'cheap', sel: '.sql-desk #results [data-columns="name,price"] tbody', op: 'text', eq: 'Mint3Fern9', expect: 'Mint 3, then Fern 9', label: 'Cheap plants, cheapest first', why: 'Choose the columns name, price. Use WHERE price < 10 and ORDER BY price, after your changes.' },
        { id: 'joined', sel: '.sql-desk #results [data-columns="customer,name"] tbody', op: 'text', eq: 'MinaRoseOmarFern', expect: 'Mina with Rose, Omar with Fern', label: 'Each customer with their plant', why: 'Join the tables where orders.plant_id = plants.id, and show customer, then name.' }
      ],
      visualReview: 'Run the preview and read the answers from top to bottom. Can you say, for each command, which rows it touched?'
    }
  });
})();
