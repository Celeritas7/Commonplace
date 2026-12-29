/* Deploying a web app: course section 29. Original Commonplace lesson; sources in docs/SAMPLE_LESSONS.md.
 * Nothing can be put online from the preview, so script.js holds a small project and two pretend machines.
 * See lessons/html-intermediate.js for what must stay the same once shipped. */
(function () {
  'use strict';
  const { codeBlock, task, hint, principle, model } = window.WebStudioLessons;
  const html = '<main class="launch-pad">\n  <h1>Launch pad</h1>\n  <button type="button" id="run">Run on my computer</button>\n  <button type="button" id="deploy">Deploy to the host</button>\n\n  <h2>My computer</h2>\n  <p id="local">Not running.</p>\n\n  <h2>The host</h2>\n  <p id="host">Nothing is there yet.</p>\n  <ul id="steps"></ul>\n\n  <h2>In the public repository</h2>\n  <p id="repo">Nothing yet.</p>\n</main>';
  const css = '.launch-pad button {\n  margin: 0 6px 8px 0;\n  padding: 8px 12px;\n  border: 1px solid #35507f;\n  border-radius: 6px;\n  background: #eef3fb;\n  color: #1d3154;\n}\n\nh2 {\n  margin-bottom: 4px;\n  font-size: 18px;\n}\n\n#local, #host {\n  margin-top: 0;\n  font-weight: bold;\n}\n\n#steps {\n  padding: 0;\n  list-style: none;\n  font-family: monospace;\n}\n\n#steps li {\n  margin-bottom: 4px;\n  padding: 4px 8px;\n  border-left: 4px solid #35507f;\n}\n\n#steps li[data-bad] {\n  border-color: #a3341f;\n}';
  const js = o => (String.raw`// ---- index.js ----
// The wrapper lets this page start your program on two machines.
function program(process, require) {
  const express = require("express");
  const mongoose = require("mongoose");
  const app = express();

` + o.program + String.raw`}

// ---- package.json ----
const packageJson = ~{
  "name": "plant-shop",
  "scripts": {
` + o.scripts + String.raw`  },
  "dependencies": {
    "express": "^5.3.0",
    "mongoose": "^9.13.0"
  }
}~;

// ---- .gitignore ----
const gitignore = ~
` + o.ignore + String.raw`~;

// ---- .env, on my computer only ----
const dotEnv = ~
DATABASE_URL=mongodb://localhost:27017/shop
~;

// ---- The settings page of the host, already filled in ----
const hostSettings = {
  DATABASE_URL: "mongodb+srv://shop:tulip42@cluster.example/shop"
};

// ---- Stand-ins for the two machines. Leave them as they are. ----
// All names, addresses and passwords here are invented. Nothing is sent anywhere.
function settingsFrom(text) {
  return Object.fromEntries(text.split("\n").map((line) => line.trim()).filter((line) => line && line[0] !== "#").map((line) => [line.split("=")[0].trim(), line.split("=").slice(1).join("=").trim()]));
}
function start(env, databases) {              // run the program once and see what it does
  const seen = { address: "never asked", problem: "" }, routes = {};
  const express = () => ({
    get(path, run) { routes[path] = run; }, use() {}, set() {},
    listen(port, ready) { seen.port = port === undefined ? "any free port" : String(port); if (typeof port === "function") { seen.port = "any free port"; port(); } if (typeof ready === "function") { ready(); } }
  });
  express.json = express.urlencoded = express.static = () => () => {};
  const mongoose = { Schema: class {}, model: () => ({}), async connect(address) { seen.address = address; }, connection: { on() {} } };
  const require = (name) => {
    if (name === "express") { return express; }
    if (name === "mongoose") { return mongoose; }
    throw new Error("Cannot find module '" + name + "'");
  };
  try { program({ env }, require); }
  catch (error) { seen.problem = error.name + ": " + error.message; }
  if (!seen.problem && seen.address === undefined) { seen.database = "the address is undefined"; }
  else if (seen.address === "never asked") { seen.database = "the program never connects"; }
  else { const found = databases.find((known) => String(seen.address).startsWith(known)); seen.database = found ? "ok" : "no database at " + String(seen.address).replace(/\/\/[^/]*@/, "//"); }
  seen.visit = () => {
    if (!routes["/"]) { return "Cannot GET /"; }
    let answer = "(no answer)";
    const res = { status() { return res; }, send(value) { answer = String(value); }, json(value) { answer = JSON.stringify(value); } };
    try { routes["/"]({ params: {}, query: {} }, res); } catch (error) { answer = "Internal Server Error"; }
    return answer;
  };
  return seen;
}
function ignored(file) {
  return gitignore.split("\n").map((line) => line.trim()).filter((line) => line && line[0] !== "#").some((line) => {
    const pattern = line.replace(/^\//, "").replace(/\/$/, "").split("*").map((piece) => piece.replace(/[.+?^$()|[\]{}\\]/g, "\\$&")).join(".*");
    return new RegExp("^" + pattern + "$").test(file);
  });
}
document.querySelector("#run").addEventListener("click", () => {
  const show = (text) => { document.querySelector("#local").textContent = text; };
  const seen = start(settingsFrom(dotEnv), ["mongodb://localhost:27017", "mongodb://127.0.0.1:27017"]);
  if (seen.problem) { show(seen.problem); }
  else if (seen.database !== "ok") { show("Stopped: " + seen.database); }
  else if (seen.port !== "3000") { show("Nobody answers at localhost:3000. The program uses " + (seen.port || "no port") + "."); }
  else { show(seen.visit()); }
});
document.querySelector("#deploy").addEventListener("click", () => {
  const list = document.querySelector("#steps"), show = (text) => { document.querySelector("#host").textContent = text; };
  list.replaceChildren();
  const step = (name, problem) => {
    const item = document.createElement("li"), word = document.createElement("span");
    item.dataset.step = name;
    word.textContent = problem || "ok";
    if (problem) { item.dataset.bad = "true"; show("Not online: " + problem); }
    item.append(name + ": ", word);
    list.append(item);
    return !problem;
  };
  document.querySelector("#repo").textContent = [".env", ".gitignore", "index.js", "node_modules", "package.json"].filter((file) => !ignored(file)).join(", ");
  let plan = null;
  try { plan = JSON.parse(packageJson); } catch (error) { step("install", "package.json is not correct JSON"); return; }
  const missing = ["express", "mongoose"].find((name) => !Object.hasOwn(plan.dependencies || {}, name));
  if (!step("install", missing && "Cannot find module '" + missing + "'")) { return; }
  const command = (plan.scripts || {}).start;
  if (!step("start", !command ? 'Missing script: "start"' : /^node (--\S+ )*(\.\/)?index(\.js)?$/.test(command.trim()) ? "" : "cannot run “" + command + "”")) { return; }
  const seen = start(Object.assign({ PORT: "48213" }, hostSettings), ["mongodb+srv://shop:tulip42@cluster.example"]);
  if (seen.problem) { step("program", seen.problem); return; }
  if (!step("database", seen.database === "ok" ? "" : seen.database)) { return; }
  if (!step("port", seen.port === "48213" ? "" : "the host knocks on 48213, the program uses " + (seen.port || "no port"))) { return; }
  show(seen.visit());
});`).replace(/~/g, '`');
  const route = '  app.get("/", (req, res) => {\n    res.send("The plant shop is open");\n  });\n';
  const before = { program: '  mongoose.connect("mongodb://localhost:27017/shop");\n\n' + route + '\n  app.listen(3000);\n', scripts: '    "test": "echo no tests yet"\n', ignore: 'node_modules\n' };
  const after = { program: '  mongoose.connect(process.env.DATABASE_URL);\n\n' + route + '\n  const port = process.env.PORT || 3000;\n  app.listen(port);\n', scripts: '    "start": "node index.js",\n    "test": "echo no tests yet"\n', ignore: 'node_modules\n.env\n' };

  window.WebStudioLessons.add('deploying', {
    chapter: {
      file: 'js', track: 'server', name: 'Going online', short: 'Deploying', marker: 'class="launch-pad"', focus: 'app.listen(',
      label: '23 / GOING ONLINE', title: 'Move your app to a computer that never sleeps.',
      sampleTitle: 'Going online: a launch pad',
      objective: 'Prepare an app so that the same code runs on your computer and on a host, with its secrets kept out of the code.',
      sourceNote: 'Follows the topic list of course Section 29. The port, the settings file, the missing start script and the database errors were checked by running Node 22, npm, Express 5.3 and Mongoose 9.13. There is no separate study book for this section, so its transcript has not been reviewed. Nothing was put online for this lesson, and the practice only pretends to. The course uses a host called Heroku, whose free plan has ended. The steps here are the same on most hosts, but names and prices change, so read the pages of the host you choose.',
      sources: [
        { label: 'Node.js · Environment variables', url: 'https://nodejs.org/en/learn/command-line/how-to-read-environment-variables-from-nodejs' },
        { label: 'npm · npm start', url: 'https://docs.npmjs.com/cli/commands/npm-start' },
        { label: 'MongoDB Atlas · Get started', url: 'https://www.mongodb.com/docs/atlas/getting-started/' },
        { label: 'Express · Production best practices: security', url: 'https://expressjs.com/en/advanced/best-practice-security.html' }
      ],
      taskTitle: 'Use the host’s port.', taskText: 'In script.js, change app.listen(3000) to app.listen(process.env.PORT || 3000). Run the preview and press Run on my computer. It should still say that the shop is open.',
      challengeTitle: 'Make it ready.', challengeText: 'Change four small things so that the plant shop runs on both machines and keeps its secrets.',
      parts: [
        '<p>Your app runs at <code>localhost</code>. That is your own computer. When you close it, the app is gone, and nobody else could open it anyway.</p>' +
        '<p>To <strong>deploy</strong> an app is to put it on a computer that is always on and that everyone can reach. The company that owns this computer is your <strong>host</strong>.</p>' +
        codeBlock('const port = process.env.PORT || 3000;\napp.listen(port);', 'index.js') +
        '<p>Most of the work is small and happens before you deploy. This line is part of it.</p>' +
        principle('The code stays the same everywhere. What differs between machines comes from outside the code.'),

        '<p>Three things live in three places.</p>' +
        model([['Your code', 'In a Git<br>repository'], ['Your app', 'Runs on<br>the host'], ['Your data', 'In a database<br>on the internet']]) +
        '<p>The host copies your code, runs <code>npm install</code>, and starts the program. A page made only of HTML, CSS and browser JavaScript needs less: a host for files is enough. A server needs a host that runs Node.</p>' +
        '<p>Your database moves too. The one on your computer cannot be reached from the host. MongoDB’s own service for this is called <strong>Atlas</strong>. It gives you an address with a user name and a password in it.</p>' +
        '<p>So the two machines need different values. A program finds them in <strong>environment variables</strong>: small settings that the machine hands over when the program starts. In Node they are in <code>process.env</code>.</p>',

        '<p><strong>One: the port.</strong> The host chooses the port and puts it in <code>PORT</code>. On your computer there is no such setting, so the part after <code>||</code> is used.</p>' +
        codeBlock('const port = process.env.PORT || 3000;\napp.listen(port);', 'index.js') +
        '<p><strong>Two: the database address.</strong> It holds a password, so it must not be in the code.</p>' +
        codeBlock('mongoose.connect(process.env.DATABASE_URL);', 'index.js') +
        '<p>On your computer, the value goes in a file called <code>.env</code>. On the host, you type it in the settings page.</p>' +
        codeBlock('DATABASE_URL=mongodb://localhost:27017/shop', '.env', false) +
        '<p>Node reads the file if you ask: <code>node --env-file=.env index.js</code>. Older projects use a package called dotenv for this.</p>' +
        '<p><strong>Three: keep .env at home.</strong> The file must never enter Git.</p>' +
        codeBlock('node_modules\n.env', '.gitignore', false) +
        '<p><strong>Four: tell the host how to start.</strong> It runs <code>npm start</code>, which looks here:</p>' +
        codeBlock('"scripts": {\n  "start": "node index.js"\n}', 'package.json', false),

        '<p>This lesson has its own page. The whole project is in <code>script.js</code>, one file below the other. Two buttons start it on two machines.</p>' +
        '<p>Press <strong>Run on my computer</strong>: the shop is open. Press <strong>Deploy to the host</strong>: it is not online, and a line says why.</p>' +
        task('Use the host’s port.', 'In <code>script.js</code>, change <code>app.listen(3000)</code> to <code>app.listen(process.env.PORT || 3000)</code>. Run the preview and press <strong>Run on my computer</strong> again. It should still work.') +
        '<p>The host still stops at an earlier step. You will solve the others in the challenge.</p>' +
        '<p>For a real app the order is: make the database in Atlas, push your code to GitHub, connect the host to that repository, type the settings, and deploy. After that, most hosts deploy again whenever you push.</p>',

        '<p>Your <code>.env</code> file holds <code>DATABASE_URL</code>, and <code>.gitignore</code> lists <code>.env</code>. You deploy, but you type nothing in the host’s settings.</p>' +
        codeBlock('console.log(process.env.DATABASE_URL);', 'index.js', false) + '<p><strong>What does the host log?</strong></p>',

        '<h3>It works on my computer</h3><p>When something fails online, open the <strong>logs</strong> on the host first. They show what your program printed and why it stopped.</p>' +
        '<h3>ECONNREFUSED 127.0.0.1:27017</h3><p>The program on the host looks for a database on the host itself. The address in the settings is missing or is still the local one.</p>' +
        '<h3>Atlas does not answer</h3><p>Atlas lets in only the internet addresses on its access list. Add the one your host uses. And a sign such as <code>@</code> in the password must be written as <code>%40</code> in the address.</p>' +
        '<h3>The secret is already in Git</h3><p>Adding <code>.env</code> to <code>.gitignore</code> later does not remove it from old commits. Treat the password as known to everyone: make a new one.</p>' +
        '<h3>Files that vanish</h3><p>Many hosts give a program a fresh disk at every start. Do not keep visitors’ files or data there. Use the database.</p>' +
        '<h3>Surprise costs</h3><p>Before you type in a card number, find out what is free, and what happens when you go over it.</p>',

        '<p>Get the plant shop ready to travel.</p>' +
        task('Make it ready', 'Use the host’s port, or 3000 when there is none. Take the database address from <code>process.env.DATABASE_URL</code>. Add a <code>start</code> script that runs <code>node index.js</code>. Keep <code>.env</code> out of the repository. The shop must be open on both machines.', 'challenge') +
        hint('Give me a hint', '<p>Press <strong>Deploy to the host</strong> after each change. It stops at the first problem and names it. In <code>package.json</code>, put a comma between two scripts, but not after the last one.</p>') +
        hint('Show one possible answer', codeBlock('// index.js\nmongoose.connect(process.env.DATABASE_URL);\n\nconst port = process.env.PORT || 3000;\napp.listen(port);\n\n// package.json\n"scripts": {\n  "start": "node index.js",\n  "test": "echo no tests yet"\n}\n\n// .gitignore\nnode_modules\n.env', 'script.js', false)) +
        '<p>In a real project these are three separate files, and <code>program</code> has no wrapper around it.</p>',

        '<ul><li>To deploy is to run your app on a host that is always on.</li><li><code>process.env.PORT || 3000</code> works on both machines.</li><li>Addresses and passwords live in <code>.env</code> at home, and in the settings on the host.</li><li><code>.gitignore</code> lists <code>node_modules</code> and <code>.env</code>.</li><li><code>npm start</code> needs a <code>start</code> script.</li></ul>' +
        principle('If a value is secret, or differs between machines, it does not belong in the code.') +
        '<p>Your app now has visitors. Next, you will build a server that other programs can visit too.</p>'
      ],
      prediction: { options: ['The address from my .env file', 'undefined', 'mongodb://localhost:27017'], answer: 1, correct: 'Yes. The file stayed at home, as it should. The host knows only what you type in its settings.', wrong: 'The file is listed in .gitignore. Did it ever reach the host?' },
      quiz: [
        { q: 'What is wrong with app.listen(3000) on a host?', a: ['The host chooses the port', '3000 is too high', 'listen works only at home'], correct: 0, why: 'It tells your program the port in process.env.PORT.' },
        { q: 'Where does the database password belong on the host?', a: ['In index.js', 'In the settings of the host', 'In package.json'], correct: 1, why: 'Code is copied and shared. Settings stay on the machine.' },
        { q: 'What does npm start look for?', a: ['A file called start.js', 'The newest file', 'The start line in scripts'], correct: 2, why: 'It is in package.json, for example "start": "node index.js".' },
        { q: 'You pushed a password to GitHub by mistake. What is the first thing to do?', a: ['Add the file to .gitignore', 'Make a new password', 'Rename the file'], correct: 1, why: 'It stays in the old commits, and others may have copied it.' },
        { q: 'The app fails online but works at home. Where do you look first?', a: ['In the logs of the host', 'In the CSS', 'In a new project'], correct: 0, why: 'The logs show the error your program stopped with.' }
      ]
    },

    drills: {
      match: { ask: 'Where does it belong?', choices: ['In the repository', 'Only on each machine'],
        rows: [{ term: 'index.js', answer: 0 }, { term: 'the database password', answer: 1 }, { term: 'package.json', answer: 0 }, { term: 'node_modules', answer: 1 }],
        why: 'Share what people need to build the app. Secrets stay on the machine, and npm install makes node_modules again.' },
      drills: [
        { name: 'read-a-setting', title: 'Read a setting',
          concept: 'Settings from the machine are in <code>process.env</code>.',
          d1: { kind: 'Fill the blank', ask: 'Use the port from the host, or 4000 at home.', code: 'const port = process.{{1}}.{{2}} {{3}} 4000;\napp.listen(port);',
            blanks: [{ a: 'env', lures: ['host'] }, { a: 'PORT', lures: ['listen'] }, { a: '||', lures: ['&&'] }],
            why: 'When <code>PORT</code> is not set, it is <code>undefined</code>, and the value after <code>||</code> is used.' },
          d2: { kind: 'Spot the bug', ask: 'The host says that no port was found. Why?', code: 'const port = 3000 || process.env.PORT;\napp.listen(port);',
            options: ['PORT must be small letters.', '3000 comes first, so it always wins.', 'listen needs two values.'], answer: 1,
            why: 'Turn them around: <code>process.env.PORT || 3000</code>.' } },
        { name: 'keep-a-secret', title: 'Keep a secret',
          concept: 'The code says the <b>name</b> of a secret, never the secret.',
          d1: { kind: 'Fill the blank', ask: 'Keep a mail key out of the code and out of Git.', code: '# .env\nMAIL_KEY=abc123\n\n# .gitignore\n{{1}}\n\n// index.js\nconst key = process.env.{{2}};',
            blanks: [{ a: '.env', lures: ['index.js'] }, { a: 'MAIL_KEY', lures: ['abc123'] }],
            why: 'The code is safe to share: it holds only the name.' },
          d2: { kind: 'Spot the bug', ask: 'The key is in a separate file. Why is it still not safe?', code: '# .gitignore\nnode_modules',
            options: ['.env is not on the list, so Git will take it.', 'node_modules holds the key.', 'The file needs a longer name.'], answer: 0,
            why: 'Add <code>.env</code> before your first commit.' } },
        { name: 'start-the-app', title: 'Tell it how to start',
          concept: '<code>npm start</code> reads <b>package.json</b>.',
          d1: { kind: 'Fill the blank', ask: 'The program is in server.js. Let npm start run it.', code: '"{{1}}": {\n  "{{2}}": "{{3}} server.js"\n}',
            blanks: [{ a: 'scripts', lures: ['dependencies'] }, { a: 'start', lures: ['run'] }, { a: 'node', lures: ['npm'] }],
            why: 'It is the same command you type at home.' },
          d2: { kind: 'Spot the bug', ask: 'At home all is well. The host says: Cannot find module \'mongoose\'. Why?', code: '"dependencies": {\n  "express": "^5.3.0"\n}',
            options: ['mongoose is not in dependencies.', 'express is too new.', 'The host has no internet.'], answer: 0,
            why: 'The host installs only what is listed. <code>npm install mongoose</code> adds it.' } }
      ]
    },

    exercise: {
      id: 'deploy-plant-shop', title: 'Make it ready',
      goal: 'In script.js, listen on process.env.PORT or 3000, connect to process.env.DATABASE_URL, add a start script that runs node index.js, and keep .env out of the repository. The shop must be open on both machines.',
      hints: [
        'In program: mongoose.connect(process.env.DATABASE_URL); and app.listen(process.env.PORT || 3000);',
        'In packageJson, inside "scripts", add a line above "test": "start": "node index.js", and keep the comma at its end.',
        'In gitignore, write .env on its own line, below node_modules.'
      ],
      starter: { html: html, css: css, js: js(before) },
      solution: { html: html, css: css, js: js(after) },
      checks: [
        { id: 'home', sel: '.launch-pad #local', op: 'text', run: [['click', '#run']], eq: 'The plant shop is open', expect: 'The plant shop is open', label: 'It still runs on my computer', why: 'At home there is no PORT, so || 3000 is needed. The address comes from .env.' },
        { id: 'secret', sel: '.launch-pad #repo', op: 'text', run: [['click', '#deploy']], eq: '.gitignore, index.js, package.json', expect: '.gitignore, index.js, package.json', label: 'No secrets in the repository', why: 'Put .env on its own line in gitignore, and keep node_modules there.' },
        { id: 'start', sel: '.launch-pad #steps [data-step="start"] span', op: 'text', eq: 'ok', expect: 'ok', label: 'The host can start it', why: 'Add "start": "node index.js" to scripts, with a comma between the two lines.' },
        { id: 'database', sel: '.launch-pad #steps [data-step="database"] span', op: 'text', eq: 'ok', expect: 'ok', label: 'The host reaches the database', why: 'Connect to process.env.DATABASE_URL, without quotes around it.' },
        { id: 'port', sel: '.launch-pad #steps [data-step="port"] span', op: 'text', eq: 'ok', expect: 'ok', label: 'It listens on the host’s port', why: 'Use process.env.PORT || 3000, in this order.' },
        { id: 'open', sel: '.launch-pad #host', op: 'text', eq: 'The plant shop is open', expect: 'The plant shop is open', label: 'Visitors see the shop', why: 'Solve the step that the host names, and keep the route for "/".' }
      ],
      visualReview: 'Run the preview and press both buttons. Then read your index.js once more: could you show it to a stranger?'
    }
  });
})();
